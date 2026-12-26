import { useRef, useState, type SetStateAction } from 'react';
import { getConversations } from '../../services/chat/chatService';
import type { MessagesCache } from './messagesCache';
import type { Conversation, Message } from './types';

export function useConversations(onLoadError: (message: string) => void) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversation, setCurrentConversationState] = useState<
    string | null
  >(null);
  const [messagesCache, setMessagesCache] = useState<MessagesCache>({});
  const [freshConversationIds, setFreshConversationIds] = useState<Set<string>>(
    () => new Set(),
  );
  const seenConversationIdsRef = useRef<Set<string>>(new Set());
  const initialConversationsLoadedRef = useRef(false);
  const currentConversationRef = useRef<string | null>(null);

  const setCurrentConversation = (value: SetStateAction<string | null>) => {
    setCurrentConversationState((prev) => {
      const next = typeof value === 'function' ? value(prev) : value;
      // Sync immediately inside the updater so in-flight older-page fetches
      // that resolve after the switch commits see the new id.
      currentConversationRef.current = next;
      return next;
    });
  };

  const markConversationFresh = (id: string) => {
    seenConversationIdsRef.current.add(id);
    setFreshConversationIds((prev) => new Set(prev).add(id));
  };

  const loadConversations = async () => {
    try {
      const data = await getConversations();
      const isInitialLoad = !initialConversationsLoadedRef.current;
      if (isInitialLoad) {
        data.forEach((c: Conversation) =>
          seenConversationIdsRef.current.add(c.id),
        );
        initialConversationsLoadedRef.current = true;
      } else {
        const newcomers = data
          .map((c: Conversation) => c.id)
          .filter((id: string) => !seenConversationIdsRef.current.has(id));
        newcomers.forEach((id: string) =>
          seenConversationIdsRef.current.add(id),
        );
        if (newcomers.length) {
          setFreshConversationIds((prev) => {
            const next = new Set(prev);
            newcomers.forEach((id: string) => next.add(id));
            return next;
          });
        }
      }
      setConversations(data);
      if (isInitialLoad) {
        setCurrentConversation((prev) => prev ?? data[0]?.id ?? null);
      }
    } catch (error) {
      console.error('Error loading conversations:', error);
      onLoadError('Não foi possível carregar suas conversas.');
    }
  };

  const handleNewConversation = (onResetMessages: () => void) => {
    currentConversationRef.current = null;
    setCurrentConversation(null);
    onResetMessages();
  };

  const openConversation = (
    id: string,
    onShowMessages: (messages: Message[] | undefined) => void,
  ) => {
    currentConversationRef.current = id;
    setCurrentConversation(id);
    onShowMessages(messagesCache[id]?.messages);
  };

  const clearFresh = (id: string) => {
    setFreshConversationIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const clearAllLocal = () => {
    setConversations([]);
    setMessagesCache({});
    seenConversationIdsRef.current = new Set();
    setFreshConversationIds(new Set());
    currentConversationRef.current = null;
    setCurrentConversation(null);
  };

  const conversationTitle = currentConversation
    ? conversations.find((c) => c.id === currentConversation)?.title ||
      'Conversa'
    : 'Nova Conversa';

  return {
    conversations,
    setConversations,
    currentConversation,
    setCurrentConversation,
    currentConversationRef,
    messagesCache,
    setMessagesCache,
    freshConversationIds,
    setFreshConversationIds,
    seenConversationIdsRef,
    loadConversations,
    markConversationFresh,
    clearFresh,
    clearAllLocal,
    handleNewConversation,
    openConversation,
    conversationTitle,
  };
}
