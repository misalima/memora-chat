export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  lastMessage: string | null;
  updatedAt: string;
}

export interface MemoryExcerpt {
  id: string;
  role: 'user' | 'assistant';
  snippet: string;
  similarity: number;
  createdAt: string;
}

export type UserMemoryCategory =
  | 'preference'
  | 'profile'
  | 'project'
  | 'context';

export interface MemoryUserFact {
  id: string;
  content: string;
  category: UserMemoryCategory;
  /** 0 a 1, 3 casas; ausente quando a memória entrou sem busca por similaridade */
  similarity?: number;
}

export interface MemoryMeta {
  conversationId: string;
  userMessageId: string;
  shortTermCount: number;
  summaryUsed: boolean;
  summaryPreview: string | null;
  excerpts: MemoryExcerpt[];
  /** fatos do usuário injetados neste turno */
  userMemories?: MemoryUserFact[];
}
