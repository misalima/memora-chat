import api from '../api';
import { handleUnauthorized } from '../auth/session';
import type { MemoryMeta, Message } from '../../pages/chat/types';

export type { MemoryExcerpt, MemoryMeta } from '../../pages/chat/types';

export interface SendMessageData {
  content: string;
  conversationId?: string;
}

export interface StreamHandlers {
  onConversationReady?: (data: {
    conversationId: string;
    userMessageId: string;
  }) => void;
  onToken?: (token: string) => void;
  onDone?: (data: {
    id: string;
    content: string;
    conversationId: string;
    createdAt: string;
    partial?: true;
  }) => void;
  onTitleUpdated?: (data: { conversationId: string; title: string }) => void;
  onMemory?: (data: MemoryMeta) => void;
  onError?: (message: string) => void;
}

export const sendMessageStream = async (
  data: SendMessageData,
  handlers: StreamHandlers,
  signal?: AbortSignal,
) => {
  const token = localStorage.getItem('token');
  const response = await fetch('/api/chat/send/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(data),
    signal,
  });

  if (response.status === 401) {
    handleUnauthorized();
    throw new Error('Sessão expirada');
  }

  if (!response.ok || !response.body) {
    throw new Error(`Stream failed (${response.status})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let eventName = 'message';

  const dispatch = (raw: string) => {
    if (!raw) return;
    try {
      const payload = JSON.parse(raw);
      if (eventName === 'conversationReady')
        handlers.onConversationReady?.(payload);
      else if (eventName === 'token') handlers.onToken?.(payload.t ?? '');
      else if (eventName === 'done') handlers.onDone?.(payload);
      else if (eventName === 'titleUpdated') handlers.onTitleUpdated?.(payload);
      else if (eventName === 'memory') handlers.onMemory?.(payload);
      else if (eventName === 'error') {
        handlers.onError?.(
          payload.message ??
            'Não foi possível gerar a resposta. Tente novamente.',
        );
      }
    } catch {
      // ignore malformed chunk
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.replace(/\r$/, '');
      if (!trimmed) {
        eventName = 'message';
        continue;
      }
      if (trimmed.startsWith('event:')) {
        eventName = trimmed.slice(6).trim();
        continue;
      }
      if (trimmed.startsWith('data:')) {
        dispatch(trimmed.slice(5).trim());
      }
    }
  }
};

export const getConversations = async () => {
  const response = await api.get('/api/chat/conversations');
  return response.data;
};

export const MESSAGES_PAGE_SIZE = 40;

export const getMessages = async (
  conversationId: string,
  params?: { limit?: number; cursor?: string },
) => {
  const response = await api.get(
    `/api/chat/conversations/${conversationId}/messages`,
    {
      params: {
        limit: params?.limit ?? MESSAGES_PAGE_SIZE,
        ...(params?.cursor ? { cursor: params.cursor } : {}),
      },
    },
  );
  return response.data as {
    conversation: { id: string; title: string };
    messages: Message[];
    nextCursor: string | null;
    hasMore: boolean;
  };
};

export const deleteConversation = async (conversationId: string) => {
  const response = await api.delete(
    `/api/chat/conversations/${conversationId}`,
  );
  return response.data;
};
