import type { ConversationMessagesPage, Message } from './types';
import { EMPTY_MESSAGES_PAGE } from './types';

export type MessagesCache = Record<string, ConversationMessagesPage>;

export function updateCacheMessages(
  prev: MessagesCache,
  conversationId: string,
  updater: (messages: Message[]) => Message[],
): MessagesCache {
  const entry = prev[conversationId] ?? EMPTY_MESSAGES_PAGE;
  return {
    ...prev,
    [conversationId]: {
      ...entry,
      messages: updater(entry.messages),
    },
  };
}

export function prependOlderPage(
  entry: ConversationMessagesPage,
  older: ConversationMessagesPage,
): ConversationMessagesPage {
  const existingIds = new Set(entry.messages.map((message) => message.id));
  const uniqueOlder = older.messages.filter(
    (message) => !existingIds.has(message.id),
  );
  return {
    messages: [...uniqueOlder, ...entry.messages],
    nextCursor: older.nextCursor,
    hasMore: older.hasMore,
  };
}
