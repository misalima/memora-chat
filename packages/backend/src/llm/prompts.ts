import type { MessageRole } from 'src/common/types/message-role';
import type { MemoryContext } from 'src/memory/interfaces';

export const SYSTEM_PROMPT = `Você é o Memora, um assistente de IA amigável e prestativo.
Você conversa de forma natural e ajuda o usuário com suas dúvidas.
Seja conciso mas completo nas respostas.`;

export const TITLE_SYSTEM_PROMPT = `Você cria títulos curtos para conversas de chat.
Responda APENAS com o título, sem aspas e sem pontuação final.
Máximo de 6 palavras. Use o mesmo idioma das mensagens.`;

export const SUMMARY_SYSTEM_PROMPT = `Você é um assistente especializado em sumarização.
Gere um resumo conciso e informativo da conversa abaixo, preservando:
- Os tópicos principais discutidos
- Decisões tomadas ou conclusões alcançadas
- Informações pessoais ou preferências mencionadas pelo usuário
- Contexto importante que possa ser relevante para continuidade

Responda APENAS com o resumo, sem prefixos como "Resumo:" ou explicações.`;

export function formatRoleLine(role: MessageRole, content: string): string {
  return `${role === 'user' ? 'Usuário' : 'Assistente'}: ${content}`;
}

export function buildTitleUserPrompt(
  userMessage: string,
  assistantMessage: string,
): string {
  return `Usuário: ${userMessage}\n\nAssistente: ${assistantMessage}\n\nTítulo:`;
}

export function buildSummaryUserPrompt(lines: string[]): string {
  return `Resuma a seguinte conversa:\n\n${lines.join('\n')}`;
}

/**
 * Builds the structured message array for the LLM from the memory context.
 * Order: System Prompt → Summary → Relevant (RAG) → Recent → Current Query
 */
export function buildMessages(
  userMessage: string,
  context: MemoryContext,
): Array<{ role: 'system' | MessageRole; content: string }> {
  const messages: Array<{ role: 'system' | MessageRole; content: string }> = [];

  messages.push({ role: 'system', content: SYSTEM_PROMPT });

  if (context.summary) {
    messages.push({
      role: 'system',
      content: `Resumo da conversa anterior:\n${context.summary}`,
    });
  }

  if (context.relevantMessages.length > 0) {
    const relevantContext = context.relevantMessages
      .map((m) => formatRoleLine(m.role, m.content))
      .join('\n');

    messages.push({
      role: 'system',
      content: `Trechos relevantes de momentos anteriores da conversa:\n${relevantContext}`,
    });
  }

  for (const msg of context.recentMessages) {
    messages.push({
      role: msg.role,
      content: msg.content,
    });
  }

  messages.push({ role: 'user', content: userMessage });

  return messages;
}
