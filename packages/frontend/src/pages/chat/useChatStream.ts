import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type MutableRefObject,
  type SetStateAction,
  type UIEvent,
} from 'react';
import {
  getMessages,
  sendMessageStream,
} from '../../services/chat/chatService';
import {
  mergeHistoryPage,
  prependOlderPage,
  updateCacheMessages,
  type MessagesCache,
} from './messagesCache';
import type { Conversation, MemoryMeta, Message } from './types';
import { MAX_COMPOSER_LENGTH } from './useSpeechDictation';

const NEAR_BOTTOM_PX = 120;
const NEAR_TOP_PX = 80;

interface UseChatStreamArgs {
  currentConversation: string | null;
  currentConversationRef: MutableRefObject<string | null>;
  messagesCache: MessagesCache;
  setMessagesCache: Dispatch<SetStateAction<MessagesCache>>;
  setCurrentConversation: Dispatch<SetStateAction<string | null>>;
  setConversations: Dispatch<SetStateAction<Conversation[]>>;
  seenConversationIdsRef: MutableRefObject<Set<string>>;
  markConversationFresh: (id: string) => void;
  loadConversations: () => Promise<void>;
  setErrorMessage: (message: string | null) => void;
  setLoading: (loading: boolean) => void;
  onAssistantIdRemap?: (from: string, to: string) => void;
}

export function useChatStream({
  currentConversation,
  currentConversationRef,
  messagesCache,
  setMessagesCache,
  setCurrentConversation,
  setConversations,
  seenConversationIdsRef,
  markConversationFresh,
  loadConversations,
  setErrorMessage,
  setLoading,
  onAssistantIdRemap,
}: UseChatStreamArgs) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [memoryByAssistantId, setMemoryByAssistantId] = useState<
    Record<string, MemoryMeta>
  >({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const sendingRef = useRef(false);
  const streamingConversationIdRef = useRef<string | null>(null);
  const activeSendIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesCacheRef = useRef(messagesCache);
  const loadingOlderRef = useRef(false);
  const nearBottomRef = useRef(true);
  const shouldJumpToBottomRef = useRef(false);
  const pendingPreserveScrollRef = useRef<number | null>(null);

  const setMessagesCacheSynced: Dispatch<SetStateAction<MessagesCache>> = (
    value,
  ) => {
    setMessagesCache((prev) => {
      const next = typeof value === 'function' ? value(prev) : value;
      messagesCacheRef.current = next;
      return next;
    });
  };

  useLayoutEffect(() => {
    messagesCacheRef.current = messagesCache;
  }, [messagesCache]);

  const cacheEntry = currentConversation
    ? messagesCache[currentConversation]
    : undefined;
  const hasMore = Boolean(cacheEntry?.historyLoaded && cacheEntry.hasMore);

  const resizeInput = () => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  const loadMessages = async (conversationId: string) => {
    setLoading(true);
    try {
      const data = await getMessages(conversationId);
      const history = {
        messages: data.messages as Message[],
        nextCursor: data.nextCursor ?? null,
        hasMore: Boolean(data.hasMore),
        historyLoaded: true,
      };
      const merged = mergeHistoryPage(
        messagesCacheRef.current[conversationId],
        history,
      );
      setMessagesCacheSynced((prev) => ({
        ...prev,
        [conversationId]: mergeHistoryPage(prev[conversationId], history),
      }));

      if (currentConversationRef.current !== conversationId) return;

      const streamingThisConversation =
        sendingRef.current &&
        conversationId === streamingConversationIdRef.current;
      if (streamingThisConversation) {
        // Show history under the in-flight bubbles without jumping.
        setMessages(merged.messages);
        return;
      }
      shouldJumpToBottomRef.current = true;
      setMessages(merged.messages);
    } catch (error) {
      console.error('Error loading messages:', error);
      setErrorMessage('Não foi possível carregar as mensagens desta conversa.');
    } finally {
      setLoading(false);
    }
  };

  const loadOlderMessages = async () => {
    const conversationId = currentConversationRef.current;
    if (!conversationId || loadingOlderRef.current) return;

    const entry = messagesCacheRef.current[conversationId];
    if (!entry?.historyLoaded || !entry.hasMore || !entry.nextCursor) return;

    loadingOlderRef.current = true;
    setLoadingOlder(true);

    try {
      const data = await getMessages(conversationId, {
        cursor: entry.nextCursor,
      });
      if (currentConversationRef.current !== conversationId) return;

      const olderPage = {
        messages: data.messages as Message[],
        nextCursor: data.nextCursor ?? null,
        hasMore: Boolean(data.hasMore),
        historyLoaded: true,
      };

      // Prepend must preserve reading position, never jump to bottom.
      shouldJumpToBottomRef.current = false;
      pendingPreserveScrollRef.current =
        scrollContainerRef.current?.scrollHeight ?? 0;
      setMessagesCacheSynced((prev) => {
        const current = prev[conversationId];
        if (!current) return prev;
        return {
          ...prev,
          [conversationId]: prependOlderPage(current, olderPage),
        };
      });
      setMessages((prev) => {
        const existingIds = new Set(prev.map((message) => message.id));
        const uniqueOlder = olderPage.messages.filter(
          (message) => !existingIds.has(message.id),
        );
        return [...uniqueOlder, ...prev];
      });
    } catch (error) {
      console.error('Error loading older messages:', error);
      setErrorMessage('Não foi possível carregar mensagens anteriores.');
    } finally {
      loadingOlderRef.current = false;
      setLoadingOlder(false);
    }
  };

  useEffect(() => {
    shouldJumpToBottomRef.current = true;
    nearBottomRef.current = true;
  }, [currentConversation]);

  useEffect(() => {
    if (!currentConversation) return;
    if (messagesCache[currentConversation]?.historyLoaded) return;
    const conversationId = currentConversation;
    const id = window.setTimeout(() => {
      void loadMessages(conversationId);
    }, 0);
    return () => window.clearTimeout(id);
    // loadMessages closes over the latest refs and setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentConversation, messagesCache]);

  useLayoutEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    if (pendingPreserveScrollRef.current !== null) {
      const previousHeight = pendingPreserveScrollRef.current;
      el.scrollTop = el.scrollHeight - previousHeight + el.scrollTop;
      pendingPreserveScrollRef.current = null;
      // Older pages never jump to bottom even if a stale flag was armed.
      shouldJumpToBottomRef.current = false;
      return;
    }

    if (shouldJumpToBottomRef.current) {
      if (messages.length === 0) return;
      el.scrollTop = el.scrollHeight;
      shouldJumpToBottomRef.current = false;
      nearBottomRef.current = true;
      return;
    }

    if (nearBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({
        behavior: sendingRef.current ? 'auto' : 'smooth',
      });
    }
  }, [messages]);

  // Tall viewports: first page may not overflow, so scroll never fires.
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || !hasMore || loadingOlder || messages.length === 0) return;
    if (el.scrollHeight <= el.clientHeight + 1) {
      void loadOlderMessages();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, hasMore, loadingOlder]);

  const handleScroll = (event: UIEvent<HTMLDivElement>) => {
    const el = event.currentTarget;
    const distanceFromBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight;
    nearBottomRef.current = distanceFromBottom < NEAR_BOTTOM_PX;

    if (
      el.scrollTop < NEAR_TOP_PX &&
      hasMore &&
      !loadingOlderRef.current &&
      messages.length > 0
    ) {
      void loadOlderMessages();
    }
  };

  const updateStreamingMessages = (
    conversationId: string | null,
    updater: (prev: Message[]) => Message[],
  ) => {
    if (conversationId) {
      setMessagesCacheSynced((prev) =>
        updateCacheMessages(prev, conversationId, updater),
      );
    }
    if (currentConversationRef.current === conversationId) {
      setMessages(updater);
    }
  };

  const dropMemory = (assistantId: string) => {
    setMemoryByAssistantId((prev) => {
      if (!(assistantId in prev)) return prev;
      const next = { ...prev };
      delete next[assistantId];
      return next;
    });
  };

  const moveMemory = (from: string, to: string) => {
    if (from === to) return;
    setMemoryByAssistantId((prev) => {
      const current = prev[from];
      if (!current) return prev;
      const next = { ...prev, [to]: current };
      delete next[from];
      return next;
    });
    onAssistantIdRemap?.(from, to);
  };

  const handleSendMessage = async (
    e: FormEvent<HTMLFormElement>,
    contentOverride?: string,
  ) => {
    e.preventDefault();
    const messageContent = (contentOverride ?? inputMessage)
      .trim()
      .slice(0, MAX_COMPOSER_LENGTH);
    if (!messageContent || sending) return;

    const sendId = activeSendIdRef.current + 1;
    activeSendIdRef.current = sendId;
    const isActiveSend = () => activeSendIdRef.current === sendId;

    sendingRef.current = true;
    setSending(true);
    setErrorMessage(null);
    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    setInputMessage('');
    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.style.height = 'auto';
      }
    });

    const userMessage: Message = {
      id: `temp-user-${Date.now()}`,
      role: 'user',
      content: messageContent,
      createdAt: new Date().toISOString(),
    };
    const assistantId = `temp-assistant-${Date.now()}`;
    const assistantMessage: Message = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
    };

    const baseMessages = messages;
    const originConversationId = currentConversation;
    streamingConversationIdRef.current = currentConversation;
    nearBottomRef.current = true;

    setMessages((prev) => [...prev, userMessage, assistantMessage]);

    let conversationId = currentConversation;
    let assistantContent = '';
    let finalAssistant: Message | null = null;

    try {
      await sendMessageStream(
        {
          content: messageContent,
          conversationId: currentConversation || undefined,
        },
        {
          onMemory: (memory) => {
            if (!isActiveSend()) return;
            setMemoryByAssistantId((prev) => ({
              ...prev,
              [assistantId]: memory,
            }));
          },
          onConversationReady: (ready) => {
            if (!isActiveSend()) return;
            conversationId = ready.conversationId;
            streamingConversationIdRef.current = ready.conversationId;
            setMessagesCacheSynced((prev) => {
              const existing = prev[ready.conversationId];
              if (existing) {
                return {
                  ...prev,
                  [ready.conversationId]: {
                    ...existing,
                    messages: [
                      ...existing.messages,
                      userMessage,
                      { ...assistantMessage, content: assistantContent },
                    ],
                  },
                };
              }

              // Brand-new chats have no prior history. Existing chats whose
              // first page has not loaded yet must not be marked historyLoaded
              // with hasMore: false — that would hide older messages forever.
              const isBrandNew = !originConversationId;
              return {
                ...prev,
                [ready.conversationId]: {
                  messages: [
                    ...baseMessages,
                    userMessage,
                    { ...assistantMessage, content: assistantContent },
                  ],
                  nextCursor: null,
                  hasMore: false,
                  historyLoaded: isBrandNew,
                },
              };
            });
            if (
              !originConversationId &&
              currentConversationRef.current === null
            ) {
              setCurrentConversation(ready.conversationId);
            }
          },
          onToken: (token) => {
            if (!isActiveSend()) return;
            assistantContent += token;
            const id = streamingConversationIdRef.current;
            if (id) {
              setMessagesCacheSynced((prev) =>
                updateCacheMessages(prev, id, (list) =>
                  list.map((msg) =>
                    msg.id === assistantId
                      ? { ...msg, content: assistantContent }
                      : msg,
                  ),
                ),
              );
            }
            if (currentConversationRef.current === id) {
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantId
                    ? { ...msg, content: assistantContent }
                    : msg,
                ),
              );
            }
          },
          onDone: (done) => {
            if (!isActiveSend()) return;
            conversationId = done.conversationId;
            finalAssistant = {
              id: done.id,
              role: 'assistant',
              content: done.content,
              createdAt: done.createdAt,
            };
            assistantContent = done.content;
            sendingRef.current = false;
            setSending(false);
            moveMemory(assistantId, done.id);
            if (currentConversationRef.current === done.conversationId) {
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantId ? finalAssistant! : msg,
                ),
              );
            }
            setMessagesCacheSynced((prev) =>
              updateCacheMessages(prev, done.conversationId, (list) => [
                ...list.filter(
                  (msg) =>
                    msg.id !== userMessage.id &&
                    msg.id !== assistantId &&
                    msg.id !== done.id,
                ),
                userMessage,
                finalAssistant!,
              ]),
            );
            if (
              !originConversationId &&
              currentConversationRef.current === null
            ) {
              setCurrentConversation(done.conversationId);
            }
            setConversations((prev) => {
              const exists = prev.some((c) => c.id === done.conversationId);
              if (exists) {
                return prev.map((c) =>
                  c.id === done.conversationId
                    ? {
                        ...c,
                        lastMessage: done.content,
                        updatedAt: new Date().toISOString(),
                      }
                    : c,
                );
              }
              return [
                {
                  id: done.conversationId,
                  title: 'Nova conversa',
                  lastMessage: done.content,
                  updatedAt: new Date().toISOString(),
                },
                ...prev,
              ];
            });
          },
          onTitleUpdated: ({ conversationId: titledId, title }) => {
            setConversations((prev) =>
              prev.map((c) => (c.id === titledId ? { ...c, title } : c)),
            );
            if (!seenConversationIdsRef.current.has(titledId)) {
              markConversationFresh(titledId);
            }
          },
          onError: (message) => {
            if (!isActiveSend()) return;
            console.error('Stream error:', message);
            setErrorMessage(message);
            dropMemory(assistantId);
            updateStreamingMessages(
              streamingConversationIdRef.current,
              (prev) => prev.filter((msg) => msg.id !== assistantId),
            );
          },
        },
        abortController.signal,
      );

      if (isActiveSend() && conversationId) {
        await loadConversations();
      }
    } catch (error) {
      if (!isActiveSend()) return;
      const aborted =
        (error instanceof DOMException && error.name === 'AbortError') ||
        (error instanceof Error && error.name === 'AbortError');
      if (aborted) {
        let stoppedId: string | null = null;
        const stoppedContent = assistantContent;
        if (!assistantContent) {
          dropMemory(assistantId);
          updateStreamingMessages(streamingConversationIdRef.current, (prev) =>
            prev.filter((msg) => msg.id !== assistantId),
          );
          if (!streamingConversationIdRef.current) {
            setMessages((prev) => prev.filter((msg) => msg.id !== assistantId));
          }
        } else {
          stoppedId = `stopped-${Date.now()}`;
          const stoppedMessage: Message = {
            id: stoppedId,
            role: 'assistant',
            content: stoppedContent,
            createdAt: new Date().toISOString(),
          };
          updateStreamingMessages(streamingConversationIdRef.current, (prev) =>
            prev.map((msg) => (msg.id === assistantId ? stoppedMessage : msg)),
          );
          if (!streamingConversationIdRef.current) {
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantId ? stoppedMessage : msg,
              ),
            );
          }
          moveMemory(assistantId, stoppedId);
        }
        const reloadId = conversationId ?? streamingConversationIdRef.current;
        if (reloadId) {
          const memoryKeyToRemap = stoppedId;
          window.setTimeout(() => {
            if (!isActiveSend()) return;
            void (async () => {
              try {
                const data = await getMessages(reloadId);
                if (!isActiveSend()) return;
                const latest = {
                  messages: data.messages as Message[],
                  nextCursor: data.nextCursor ?? null,
                  hasMore: Boolean(data.hasMore),
                  historyLoaded: true,
                };
                const merged = mergeHistoryPage(
                  messagesCacheRef.current[reloadId],
                  latest,
                );
                setMessagesCacheSynced((prev) => ({
                  ...prev,
                  [reloadId]: mergeHistoryPage(prev[reloadId], latest),
                }));
                if (currentConversationRef.current === reloadId) {
                  // Do not jump — preserve older pages and reading context.
                  setMessages(merged.messages);
                }
                if (memoryKeyToRemap && stoppedContent) {
                  const match = [...merged.messages]
                    .reverse()
                    .find(
                      (msg) =>
                        msg.role === 'assistant' &&
                        msg.content === stoppedContent,
                    );
                  if (match) {
                    moveMemory(memoryKeyToRemap, match.id);
                  }
                }
              } catch (reloadError) {
                console.error('Error reloading after stop:', reloadError);
              }
            })();
          }, 250);
        }
        return;
      }
      console.error('Error sending message:', error);
      if (error instanceof Error && error.message === 'Sessão expirada') {
        return;
      }
      setInputMessage(messageContent);
      dropMemory(assistantId);
      setErrorMessage(
        'Não foi possível enviar a mensagem. Verifique sua conexão e tente novamente.',
      );
      updateStreamingMessages(streamingConversationIdRef.current, (prev) =>
        prev.filter(
          (msg) => msg.id !== userMessage.id && msg.id !== assistantId,
        ),
      );
      if (!streamingConversationIdRef.current) {
        setMessages((prev) =>
          prev.filter(
            (msg) => msg.id !== userMessage.id && msg.id !== assistantId,
          ),
        );
      }
    } finally {
      if (isActiveSend()) {
        sendingRef.current = false;
        setSending(false);
        streamingConversationIdRef.current = null;
        abortControllerRef.current = null;
      }
    }
  };

  const stopGeneration = () => {
    abortControllerRef.current?.abort();
  };

  const prepareOpenConversation = () => {
    shouldJumpToBottomRef.current = true;
    nearBottomRef.current = true;
  };

  return {
    messages,
    setMessages,
    inputMessage,
    setInputMessage,
    sending,
    sendingRef,
    streamingConversationIdRef,
    loadMessages,
    loadOlderMessages,
    handleSendMessage,
    stopGeneration,
    inputRef,
    resizeInput,
    messagesEndRef,
    scrollContainerRef,
    handleScroll,
    loadingOlder,
    hasMore,
    prepareOpenConversation,
    memoryByAssistantId,
  };
}
