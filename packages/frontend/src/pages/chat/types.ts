export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface ConversationMessagesPage {
  messages: Message[];
  nextCursor: string | null;
  hasMore: boolean;
  /** False until the initial (or merged) history page has been fetched from the API. */
  historyLoaded: boolean;
}

export const EMPTY_MESSAGES_PAGE: ConversationMessagesPage = {
  messages: [],
  nextCursor: null,
  hasMore: false,
  historyLoaded: false,
};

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

export interface MemoryMeta {
  conversationId: string;
  userMessageId: string;
  shortTermCount: number;
  summaryUsed: boolean;
  summaryPreview: string | null;
  excerpts: MemoryExcerpt[];
}
