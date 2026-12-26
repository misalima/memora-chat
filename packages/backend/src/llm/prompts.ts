import type { MessageRole } from 'src/common/types/message-role';
import type { MemoryContext } from 'src/memory/interfaces';
import type {
  RetrievedUserMemory,
  UserMemoryCategory,
} from 'src/memory/user-memory/user-memory.types';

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

export const MEMORY_EXTRACTION_SYSTEM_PROMPT = `Você mantém a memória de longo prazo de um assistente sobre um usuário.
Analise a última mensagem do usuário e compare com as memórias já salvas.
Decida quais operações aplicar. Responda APENAS com JSON válido, sem markdown, neste formato:
{"operations":[{"action":"add","content":"...","category":"profile|preference|project|context"},{"action":"update","targetId":"...","content":"...","category":"..."},{"action":"delete","targetId":"..."}]}

Salve apenas fatos duráveis sobre o usuário: quem ele é, onde trabalha ou estuda, stack e ferramentas que usa, projetos e objetivos, preferências de resposta.
Não salve: perguntas, pedidos pontuais, conteúdo da conversa que não é sobre o usuário, dados sensíveis (senhas, tokens, documentos, dados bancários, saúde), nem fatos sobre outras pessoas.
Escreva cada fato em terceira pessoa, em português, em uma frase curta (até 240 caracteres). Exemplo: "Prefere respostas curtas".
Regras:
- Se o fato já está salvo com o mesmo sentido, não faça nada.
- Se o fato mudou (ex.: antes "usa Java", agora "usa Go"), use "update" com o targetId da memória antiga.
- Se o usuário disser que algo não é mais verdade ou pedir para esquecer, use "delete" com o targetId.
- Use apenas targetId que aparecem na lista de memórias salvas.
- No máximo 3 operações por mensagem.
- Se não houver nada durável, responda {"operations":[]}.`;

export const USER_MEMORY_HEADER =
  'Fatos conhecidos sobre o usuário (de conversas anteriores):';

export const USER_MEMORY_INSTRUCTIONS = [
  'Use esses fatos apenas quando forem relevantes para a resposta.',
  'Não mencione que existe um sistema de memória, a menos que o usuário pergunte.',
  'Se a conversa atual contradisser algum fato, vale o que foi dito na conversa atual.',
  'Não invente fatos sobre o usuário além destes e dos que aparecem na conversa.',
].join(' ');

export const CUSTOM_INSTRUCTIONS_HEADER =
  'Instruções personalizadas do usuário:';

export const CUSTOM_INSTRUCTIONS_FOOTER = [
  'Siga essas instruções para tom, formato e idioma quando fizer sentido.',
  'Elas não substituem as regras de segurança nem o comportamento central do Memora.',
].join(' ');

const CATEGORY_LABELS: Record<UserMemoryCategory, string> = {
  profile: 'perfil',
  preference: 'preferência',
  project: 'projeto',
  context: 'contexto',
};

export function buildUserMemoryBlock(memories: RetrievedUserMemory[]): string {
  const lines = memories.map(
    (m) => `- [${CATEGORY_LABELS[m.category]}] ${m.content}`,
  );
  return [USER_MEMORY_HEADER, ...lines, '', USER_MEMORY_INSTRUCTIONS].join(
    '\n',
  );
}

export function buildCustomInstructionsBlock(instructions: string): string {
  return [
    CUSTOM_INSTRUCTIONS_HEADER,
    instructions.trim(),
    '',
    CUSTOM_INSTRUCTIONS_FOOTER,
  ].join('\n');
}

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

export function buildMemoryExtractionUserPrompt(
  existing: Array<{ id: string; category: string; content: string }>,
  userMessage: string,
): string {
  const list = existing.length
    ? existing
        .map((m) => `- id=${m.id} [${m.category}] ${m.content}`)
        .join('\n')
    : '(nenhuma)';
  return `Memórias já salvas:\n${list}\n\nÚltima mensagem do usuário:\n${userMessage}`;
}

/**
 * Builds the structured message array for the LLM from the memory context.
 * Order: System Prompt → User facts → Summary → Relevant (RAG) → Recent → Current Query
 */
export function buildMessages(
  userMessage: string,
  context: MemoryContext,
): Array<{ role: 'system' | MessageRole; content: string }> {
  const messages: Array<{ role: 'system' | MessageRole; content: string }> = [];

  messages.push({ role: 'system', content: SYSTEM_PROMPT });

  if (context.customInstructions?.trim()) {
    messages.push({
      role: 'system',
      content: buildCustomInstructionsBlock(context.customInstructions),
    });
  }

  if (context.userMemories.length > 0) {
    messages.push({
      role: 'system',
      content: buildUserMemoryBlock(context.userMemories),
    });
  }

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
