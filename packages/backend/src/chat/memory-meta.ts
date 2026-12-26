import type { MessageRole } from 'src/common/types/message-role';
import type { MemoryContext } from 'src/memory/interfaces';

const SNIPPET_LENGTH = 220;
const SUMMARY_PREVIEW_LENGTH = 280;

export interface MemoryExcerpt {
  /** id da mensagem original (Message.id) */
  id: string;
  role: MessageRole;
  /** conteúdo cortado em até 220 caracteres, com "…" no fim se cortado */
  snippet: string;
  /** similaridade de cosseno, 0 a 1, arredondada em 3 casas */
  similarity: number;
  /** ISO 8601 */
  createdAt: string;
}

export interface MemoryUserFact {
  id: string;
  content: string;
  category: 'preference' | 'profile' | 'project' | 'context';
  /** 0 a 1, 3 casas; ausente quando a memória entrou sem busca por similaridade */
  similarity?: number;
}

export interface MemoryMeta {
  conversationId: string;
  /** id da mensagem do usuário deste turno */
  userMessageId: string;
  shortTermCount: number;
  summaryUsed: boolean;
  /** primeiros 280 caracteres do resumo, ou null */
  summaryPreview: string | null;
  /** trechos recuperados pelo RAG, já filtrados pelo threshold, em ordem de similaridade */
  excerpts: MemoryExcerpt[];
  /** fatos do usuário injetados neste turno */
  userMemories: MemoryUserFact[];
}

function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

export function buildMemoryMeta(
  conversationId: string,
  userMessageId: string,
  context: MemoryContext,
): MemoryMeta {
  return {
    conversationId,
    userMessageId,
    shortTermCount: context.recentMessages.length,
    summaryUsed: Boolean(context.summary),
    summaryPreview: context.summary
      ? truncate(context.summary, SUMMARY_PREVIEW_LENGTH)
      : null,
    excerpts: context.relevantMessages.map((message) => ({
      id: message.messageId,
      role: message.role,
      snippet: truncate(message.content, SNIPPET_LENGTH),
      similarity: Math.round(message.similarity * 1000) / 1000,
      createdAt: message.createdAt.toISOString(),
    })),
    userMemories: context.userMemories.map((memory) => ({
      id: memory.id,
      content: memory.content,
      category: memory.category,
      ...(memory.similarity !== undefined
        ? { similarity: Math.round(memory.similarity * 1000) / 1000 }
        : {}),
    })),
  };
}
