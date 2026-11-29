import { useEffect, useRef, useState } from 'react';
import {
    deleteConversation,
    getConversations,
    getMessages,
    sendMessageStream,
} from '../../services/chat/chatService';
import type { Conversation, Message } from './types';

export function useChatSession() {
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [currentConversation, setCurrentConversation] = useState<string | null>(null);
    const [messagesCache, setMessagesCache] = useState<Record<string, Message[]>>({});
    const [messages, setMessages] = useState<Message[]>([]);
    const [inputMessage, setInputMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<{
        id: string;
        title: string;
    } | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState('');
    const [freshConversationIds, setFreshConversationIds] = useState<Set<string>>(
        () => new Set(),
    );
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const sendingRef = useRef(false);
    const seenConversationIdsRef = useRef<Set<string>>(new Set());
    const initialConversationsLoadedRef = useRef(false);

    const markConversationFresh = (id: string) => {
        seenConversationIdsRef.current.add(id);
        setFreshConversationIds((prev) => new Set(prev).add(id));
    };

    const resizeInput = () => {
        const el = inputRef.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
    };

    const loadConversations = async () => {
        setLoading(true);
        try {
            const data = await getConversations();
            if (!initialConversationsLoadedRef.current) {
                data.forEach((c: Conversation) =>
                    seenConversationIdsRef.current.add(c.id),
                );
                initialConversationsLoadedRef.current = true;
            } else {
                const newcomers = data
                    .map((c: Conversation) => c.id)
                    .filter((id: string) => !seenConversationIdsRef.current.has(id));
                newcomers.forEach((id: string) => seenConversationIdsRef.current.add(id));
                if (newcomers.length) {
                    setFreshConversationIds((prev) => {
                        const next = new Set(prev);
                        newcomers.forEach((id: string) => next.add(id));
                        return next;
                    });
                }
            }
            setConversations(data);
            setCurrentConversation((prev) => prev ?? data[0]?.id ?? null);
        } catch (error) {
            console.error('Error loading conversations:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadMessages = async (conversationId: string) => {
        setLoading(true);
        try {
            const data = await getMessages(conversationId);
            // Stale fetch from mid-stream — keep the optimistic/streamed messages
            if (sendingRef.current) return;
            setMessages(data.messages);
            setMessagesCache((prev) => ({
                ...prev,
                [conversationId]: data.messages,
            }));
        } catch (error) {
            console.error('Error loading messages:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        // Next tick: setLoading inside the fetch must not run synchronously in the effect.
        const id = window.setTimeout(() => {
            void loadConversations();
        }, 0);
        return () => window.clearTimeout(id);
    }, []);

    useEffect(() => {
        if (!currentConversation || sendingRef.current) return;
        if (messagesCache[currentConversation]) return;
        const conversationId = currentConversation;
        const id = window.setTimeout(() => {
            void loadMessages(conversationId);
        }, 0);
        return () => window.clearTimeout(id);
    }, [currentConversation, messagesCache]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    useEffect(() => {
        if (!deleteTarget || deleting) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setDeleteTarget(null);
                setDeleteError('');
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [deleteTarget, deleting]);

    const handleSendMessage = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!inputMessage.trim() || sending) return;

        sendingRef.current = true;
        setSending(true);
        const messageContent = inputMessage;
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
                    onConversationReady: (ready) => {
                        conversationId = ready.conversationId;
                        setMessagesCache((prev) => ({
                            ...prev,
                            [ready.conversationId]: [
                                userMessage,
                                { ...assistantMessage, content: assistantContent },
                            ],
                        }));
                        if (!currentConversation) {
                            setCurrentConversation(ready.conversationId);
                        }
                    },
                    onToken: (token) => {
                        assistantContent += token;
                        setMessages((prev) =>
                            prev.map((msg) =>
                                msg.id === assistantId
                                    ? { ...msg, content: assistantContent }
                                    : msg,
                            ),
                        );
                    },
                    onDone: (done) => {
                        conversationId = done.conversationId;
                        finalAssistant = {
                            id: done.id,
                            role: 'assistant',
                            content: done.content,
                            createdAt: done.createdAt,
                        };
                        assistantContent = done.content;
                        setMessages((prev) =>
                            prev.map((msg) =>
                                msg.id === assistantId ? finalAssistant! : msg,
                            ),
                        );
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
                        if (!currentConversation) {
                            setCurrentConversation(done.conversationId);
                        }
                        if (
                            done.title &&
                            !seenConversationIdsRef.current.has(done.conversationId)
                        ) {
                            markConversationFresh(done.conversationId);
                        }
                        setConversations((prev) => {
                            const exists = prev.some((c) => c.id === done.conversationId);
                            if (exists) {
                                return prev.map((c) =>
                                    c.id === done.conversationId
                                        ? {
                                              ...c,
                                              ...(done.title ? { title: done.title } : {}),
                                              lastMessage: done.content,
                                          }
                                        : c,
                                );
                            }
                            return [
                                {
                                    id: done.conversationId,
                                    title: done.title || 'Nova conversa',
                                    lastMessage: done.content,
                                },
                                ...prev,
                            ];
                        });
                    },
                    onError: (message) => {
                        console.error('Stream error:', message);
                        if (!assistantContent) {
                            assistantContent =
                                'Desculpe, houve um erro ao gerar a resposta.';
                            setMessages((prev) =>
                                prev.map((msg) =>
                                    msg.id === assistantId
                                        ? { ...msg, content: assistantContent }
                                        : msg,
                                ),
                            );
                        }
                    },
                },
            );

            if (conversationId) {
                await loadConversations();
            }
        } catch (error) {
            console.error('Error sending message:', error);
            setInputMessage(messageContent);
            setMessages((prev) =>
                prev.filter((msg) => msg.id !== userMessage.id && msg.id !== assistantId),
            );
        } finally {
            sendingRef.current = false;
            setSending(false);
        }
    };

    const handleNewConversation = () => {
        setCurrentConversation(null);
        setMessages([]);
        setSidebarOpen(false);
    };

    const openConversation = (id: string) => {
        setCurrentConversation(id);
        setSidebarOpen(false);
        const cached = messagesCache[id];
        if (cached) setMessages(cached);
    };

    const askDeleteConversation = (event: React.MouseEvent, conversationId: string) => {
        event.stopPropagation();
        const title =
            conversations.find((c) => c.id === conversationId)?.title || 'Nova conversa';
        setDeleteError('');
        setDeleteTarget({ id: conversationId, title });
    };

    const closeDeleteModal = () => {
        if (deleting) return;
        setDeleteTarget(null);
        setDeleteError('');
    };

    const confirmDeleteConversation = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        setDeleteError('');
        const conversationId = deleteTarget.id;

        try {
            await deleteConversation(conversationId);
            seenConversationIdsRef.current.delete(conversationId);
            setFreshConversationIds((prev) => {
                const next = new Set(prev);
                next.delete(conversationId);
                return next;
            });
            setMessagesCache((prev) => {
                const next = { ...prev };
                delete next[conversationId];
                return next;
            });
            setConversations((prev) => prev.filter((c) => c.id !== conversationId));
            if (currentConversation === conversationId) {
                setCurrentConversation(null);
                setMessages([]);
            }
            setDeleteTarget(null);
        } catch (error) {
            console.error('Error deleting conversation:', error);
            setDeleteError('Não foi possível excluir a conversa.');
        } finally {
            setDeleting(false);
        }
    };

    const clearFresh = (id: string) => {
        setFreshConversationIds((prev) => {
            if (!prev.has(id)) return prev;
            const next = new Set(prev);
            next.delete(id);
            return next;
        });
    };

    const conversationTitle = currentConversation
        ? conversations.find((c) => c.id === currentConversation)?.title || 'Conversa'
        : 'Nova Conversa';

    return {
        conversations,
        currentConversation,
        messages,
        inputMessage,
        setInputMessage,
        loading,
        sending,
        sidebarOpen,
        setSidebarOpen,
        deleteTarget,
        deleting,
        deleteError,
        freshConversationIds,
        messagesEndRef,
        inputRef,
        resizeInput,
        handleSendMessage,
        handleNewConversation,
        openConversation,
        askDeleteConversation,
        closeDeleteModal,
        confirmDeleteConversation,
        clearFresh,
        conversationTitle,
    };
}
