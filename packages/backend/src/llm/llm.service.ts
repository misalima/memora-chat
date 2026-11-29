import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MemoryContext } from 'src/memory/interfaces';
import {
  InferenceConfig,
  inferenceConfig,
  inferencePost,
  inferenceStream,
} from './inference';

type ChatCompletion = { choices?: { message?: { content?: string } }[] };

/** Strip quotes/newlines and keep titles short for the sidebar. */
export function cleanTitle(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/^["'«»\s]+|["'«»\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const title = cleaned || fallback.trim() || 'Nova conversa';
  return title.length > 60 ? `${title.slice(0, 57).trimEnd()}...` : title;
}

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);
  private readonly inference: InferenceConfig;
  private model: string;

  private readonly systemPrompt = `Você é o Memora, um assistente de IA amigável e prestativo.
Você conversa de forma natural e ajuda o usuário com suas dúvidas.
Seja conciso mas completo nas respostas.`;

  constructor(private configService: ConfigService) {
    this.inference = inferenceConfig(this.configService);
    this.model = this.configService.get('LLM_MODEL', 'llama-3.3-70b-versatile');

    if (this.inference.enabled) {
      this.logger.log(
        `LLM client initialized (${this.inference.baseUrl}) model: ${this.model}`,
      );
    } else {
      this.logger.warn('LLM_API_KEY not configured, using mock mode');
    }
  }

  /**
   * Generates a chat response using the full memory context.
   */
  async generateResponse(
    userMessage: string,
    context: MemoryContext,
  ): Promise<string> {
    this.logger.log(
      `Generating response for: ${userMessage.substring(0, 50)}...`,
    );

    if (!this.inference.enabled) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      return this.getMockResponse(userMessage);
    }

    try {
      const messages = this.buildMessages(userMessage, context);
      this.logger.log('Request sent to LLM, awaiting response...');

      const response = await inferencePost<ChatCompletion>(
        this.inference,
        '/chat/completions',
        {
          messages,
          temperature: 0.7,
          top_p: 1.0,
          max_tokens: 500,
          model: this.model,
        },
        45_000,
      );

      return (
        response.choices?.[0]?.message?.content ||
        'Desculpe, não consegui gerar uma resposta.'
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('TIMEOUT')) {
        this.logger.error('LLM timeout - resposta muito lenta');
        return 'A IA está demorando para responder. Tente novamente em alguns instantes.';
      }
      this.logger.error('LLM error:', message);
      return 'Desculpe, estou com problemas técnicos. Tente novamente mais tarde.';
    } finally {
      this.logger.log('Finished processing LLM response');
    }
  }

  /** Yields response tokens as the model generates them. */
  async *streamResponse(
    userMessage: string,
    context: MemoryContext,
  ): AsyncGenerator<string> {
    this.logger.log(
      `Streaming response for: ${userMessage.substring(0, 50)}...`,
    );

    if (!this.inference.enabled) {
      const mock = this.getMockResponse(userMessage);
      for (const piece of mock.split(/(\s+)/).filter(Boolean)) {
        await new Promise((resolve) => setTimeout(resolve, 18));
        yield piece;
      }
      return;
    }

    const messages = this.buildMessages(userMessage, context);
    yield* inferenceStream(
      this.inference,
      {
        messages,
        temperature: 0.7,
        top_p: 1.0,
        max_tokens: 500,
        model: this.model,
      },
      45_000,
    );
  }

  /** Short sidebar title from the first user + assistant exchange. */
  async generateTitle(
    userMessage: string,
    assistantMessage: string,
  ): Promise<string> {
    const fallback = userMessage.slice(0, 60);

    if (!this.inference.enabled) {
      return cleanTitle(fallback, 'Nova conversa');
    }

    try {
      const response = await inferencePost<ChatCompletion>(
        this.inference,
        '/chat/completions',
        {
          messages: [
            {
              role: 'system',
              content: `Você cria títulos curtos para conversas de chat.
Responda APENAS com o título, sem aspas e sem pontuação final.
Máximo de 6 palavras. Use o mesmo idioma das mensagens.`,
            },
            {
              role: 'user',
              content: `Usuário: ${userMessage}\n\nAssistente: ${assistantMessage}\n\nTítulo:`,
            },
          ],
          temperature: 0.3,
          max_tokens: 24,
          model: this.model,
        },
        15_000,
      );

      return cleanTitle(
        response.choices?.[0]?.message?.content ?? '',
        fallback,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Title generation failed: ${message}`);
      return cleanTitle(fallback, 'Nova conversa');
    }
  }

  /**
   * Generates a rolling summary of a conversation segment.
   * Used by RollingSummaryService when the conversation exceeds the threshold.
   */
  async generateSummary(messages: string[]): Promise<string> {
    this.logger.log(
      `Generating rolling summary for ${messages.length} messages`,
    );

    if (!this.inference.enabled) {
      return `[Mock Summary] Resumo de ${messages.length} mensagens da conversa.`;
    }

    try {
      const response = await inferencePost<ChatCompletion>(
        this.inference,
        '/chat/completions',
        {
          messages: [
            {
              role: 'system',
              content: `Você é um assistente especializado em sumarização.
Gere um resumo conciso e informativo da conversa abaixo, preservando:
- Os tópicos principais discutidos
- Decisões tomadas ou conclusões alcançadas
- Informações pessoais ou preferências mencionadas pelo usuário
- Contexto importante que possa ser relevante para continuidade

Responda APENAS com o resumo, sem prefixos como "Resumo:" ou explicações.`,
            },
            {
              role: 'user',
              content: `Resuma a seguinte conversa:\n\n${messages.join('\n')}`,
            },
          ],
          temperature: 0.3,
          max_tokens: 500,
          model: this.model,
        },
        45_000,
      );

      return response.choices?.[0]?.message?.content || 'Resumo indisponível.';
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Summary generation failed: ${message}`);
      return `Resumo automático indisponível (${messages.length} mensagens).`;
    }
  }

  /**
   * Builds the structured message array for the LLM from the memory context.
   * Order: System Prompt → Summary → Relevant (RAG) → Recent → Current Query
   */
  private buildMessages(
    userMessage: string,
    context: MemoryContext,
  ): Array<{ role: string; content: string }> {
    const messages: Array<{ role: string; content: string }> = [];

    // 1. System prompt
    messages.push({ role: 'system', content: this.systemPrompt });

    // 2. Rolling summary (if available)
    if (context.summary) {
      messages.push({
        role: 'system',
        content: `Resumo da conversa anterior:\n${context.summary}`,
      });
    }

    // 3. RAG-retrieved relevant messages (as additional context)
    if (context.relevantMessages.length > 0) {
      const relevantContext = context.relevantMessages
        .map(
          (m) =>
            `${m.role === 'user' ? 'Usuário' : 'Assistente'}: ${m.content}`,
        )
        .join('\n');

      messages.push({
        role: 'system',
        content: `Trechos relevantes de momentos anteriores da conversa:\n${relevantContext}`,
      });
    }

    // 4. Recent messages (short-term window)
    for (const msg of context.recentMessages) {
      messages.push({
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.content,
      });
    }

    // 5. Current user message
    messages.push({ role: 'user', content: userMessage });

    return messages;
  }

  private getMockResponse(userMessage: string): string {
    const responses = [
      `Olá! Você disse: "${userMessage.substring(0, 80)}..." Como posso ajudar?`,
      `Interessante! Me conte mais sobre isso.`,
      `Entendo. Vamos explorar esse assunto juntos.`,
      `Essa é uma ótima pergunta! Vou pensar sobre o que você falou.`,
      `Com base no que você disse, eu sugiro... (modo simulação)`,
    ];
    return responses[Math.floor(Math.random() * responses.length)];
  }
}
