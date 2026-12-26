import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import {
  getMessages,
  sendMessageStream,
} from '../../services/chat/chatService';
import type { Conversation, MemoryMeta, Message } from './types';
import { MAX_COMPOSER_LENGTH } from './useSpeechDictation';

interface UseChatStreamArgs {
  currentConversation: string | null;
  currentConversationRef: MutableRefObject<string | null>;
  messagesCache: Record<string, Message[]>;
  setMessagesCache: Dispatch<SetStateAction<Record<string, Message[]>>>;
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
  const [memoryByAssistantId, setMemoryByAssistantId] = useState<
    Record<string, MemoryMeta>
  >({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const sendingRef = useRef(false);
  const streamingConversationIdRef = useRef<string | null>(null);
  const activeSendIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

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
      if (
        sendingRef.current &&
        conversationId === streamingConversationIdRef.current
      ) {
        return;
      }
      setMessagesCache((prev) => ({
        ...prev,
        [conversationId]: data.messages,
      }));
      if (currentConversationRef.current === conversationId) {
        setMessages(data.messages);
      }
    } catch (error) {
      console.error('Error loading messages:', error);
      setErrorMessage('Não foi possível carregar as mensagens desta conversa.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!currentConversation) return;
    if (
      sendingRef.current &&
      currentConversation === streamingConversationIdRef.current
    ) {
      return;
    }
    if (messagesCache[currentConversation]) return;
    const conversationId = currentConversation;
    const id = window.setTimeout(() => {
      void loadMessages(conversationId);
    }, 0);
    return () => window.clearTimeout(id);
    // loadMessages closes over the latest refs and setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentConversation, messagesCache]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const updateStreamingMessages = (
    conversationId: string | null,
    updater: (prev: Message[]) => Message[],
  ) => {
    if (conversationId) {
      setMessagesCache((prev) => ({
        ...prev,
        [conversationId]: updater(prev[conversationId] ?? []),
      }));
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
            setMessagesCache((prev) => ({
              ...prev,
              [ready.conversationId]: [
                ...(prev[ready.conversationId] ?? baseMessages),
                userMessage,
                { ...assistantMessage, content: assistantContent },
              ],
            }));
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
            setMessagesCache((prev) => {
              if (!id) return prev;
              return {
                ...prev,
                [id]: (prev[id] ?? []).map((msg) =>
                  msg.id === assistantId
                    ? { ...msg, content: assistantContent }
                    : msg,
                ),
              };
            });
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
            setMessagesCache((prev) => ({
              ...prev,
              [done.conversationId]: [
                ...(prev[done.conversationId] || []).filter(
                  (msg) =>
                    msg.id !== userMessage.id &&
                    msg.id !== assistantId &&
                    msg.id !== done.id,
                ),
                userMessage,
                finalAssistant!,
              ],
            }));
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
                const serverMessages = data.messages as Message[];
                setMessagesCache((prev) => ({
                  ...prev,
                  [reloadId]: serverMessages,
                }));
                if (currentConversationRef.current === reloadId) {
                  setMessages(serverMessages);
                }
                if (memoryKeyToRemap && stoppedContent) {
                  const match = [...serverMessages]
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

  return {
    messages,
    setMessages,
    inputMessage,
    setInputMessage,
    sending,
    sendingRef,
    streamingConversationIdRef,
    loadMessages,
    handleSendMessage,
    stopGeneration,
    inputRef,
    resizeInput,
    messagesEndRef,
    memoryByAssistantId,
  };
}
