import type { ConversationMessagesPage, Message } from './types';
import { EMPTY_MESSAGES_PAGE } from './types';

export type MessagesCache = Record<string, ConversationMessagesPage>;

function isBefore(a: Message, b: Message): boolean {
  const timeA = new Date(a.createdAt).getTime();
  const timeB = new Date(b.createdAt).getTime();
  if (timeA !== timeB) return timeA < timeB;
  return a.id < b.id;
}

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
    historyLoaded: true,
  };
}

/**
 * Merge a freshly fetched latest page with any already-loaded local messages.
 * Older pages already in the cache keep their `nextCursor` / `hasMore`.
 * Local-only messages newer than the page (e.g. in-flight stream) stay at the end.
 */
export function mergeHistoryPage(
  local: ConversationMessagesPage | undefined,
  history: ConversationMessagesPage,
): ConversationMessagesPage {
  const historyPage: ConversationMessagesPage = {
    ...history,
    historyLoaded: true,
  };
  if (!local?.messages.length) {
    return historyPage;
  }

  const historyIds = new Set(historyPage.messages.map((message) => message.id));
  const localOnly = local.messages.filter(
    (message) => !historyIds.has(message.id),
  );
  const oldestHistory = historyPage.messages[0];
  if (!oldestHistory) {
    return {
      messages: local.messages,
      nextCursor: local.nextCursor,
      hasMore: local.hasMore,
      historyLoaded: true,
    };
  }

  const older = localOnly.filter((message) => isBefore(message, oldestHistory));
  const newer = localOnly.filter((message) => !isBefore(message, oldestHistory));
  const preservedOlder = older.length > 0;

  return {
    messages: [...older, ...historyPage.messages, ...newer],
    nextCursor: preservedOlder ? local.nextCursor : historyPage.nextCursor,
    hasMore: preservedOlder ? local.hasMore : historyPage.hasMore,
    historyLoaded: true,
  };
}
