import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
    deleteConversation,
    getConversations,
    getMessages,
    sendMessageStream,
} from '../../services/chat/chatService';
import { logout, getCurrentUser } from '../../services/auth/authService';
import { ThemeToggle } from '../../components/ThemeToggle';

interface Message {
    id: string;
    role: string;
    content: string;
    createdAt: string;
}

interface Conversation {
    id: string;
    title: string;
    lastMessage: string | null;
}

const ChatPage: React.FC = () => {
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [currentConversation, setCurrentConversation] = useState<string | null>(null);
    const [messagesCache, setMessagesCache] = useState<Record<string, Message[]>>({});
    const [messages, setMessages] = useState<Message[]>([]);
    const [inputMessage, setInputMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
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
    const user = getCurrentUser();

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

    useEffect(() => {
        loadConversations();
    }, []);

    useEffect(() => {
        if (!currentConversation) {
            setMessages([]);
            return;
        }
        // Don't clobber the in-flight stream when conversationReady assigns the new id
        if (sendingRef.current) return;

        if (messagesCache[currentConversation]) {
            setMessages(messagesCache[currentConversation]);
        } else {
            loadMessages(currentConversation);
        }
    }, [currentConversation]);

    useEffect(() => {
        scrollToBottom();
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

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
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
        if (messagesCache[conversationId]) {
            setMessages(messagesCache[conversationId]);
            return;
        }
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
                            const exists = prev.some(
                                (c) => c.id === done.conversationId,
                            );
                            if (exists) {
                                return prev.map((c) =>
                                    c.id === done.conversationId
                                        ? {
                                              ...c,
                                              ...(done.title
                                                  ? { title: done.title }
                                                  : {}),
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
                prev.filter(
                    (msg) => msg.id !== userMessage.id && msg.id !== assistantId,
                ),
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
    };

    const askDeleteConversation = (
        event: React.MouseEvent,
        conversationId: string,
    ) => {
        event.stopPropagation();
        const title =
            conversations.find((c) => c.id === conversationId)?.title ||
            'Nova conversa';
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
                const { [conversationId]: _removed, ...rest } = prev;
                return rest;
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

    const normalizedSearch = searchQuery.trim().toLowerCase();
    const filteredConversations = normalizedSearch
        ? conversations.filter((conv) => {
              const title = (conv.title || '').toLowerCase();
              const preview = (conv.lastMessage || '').toLowerCase();
              return title.includes(normalizedSearch) || preview.includes(normalizedSearch);
          })
        : conversations;

    const conversationTitle = currentConversation
        ? conversations.find((c) => c.id === currentConversation)?.title || 'Conversa'
        : 'Nova Conversa';

    return (
        <div className="relative flex h-screen bg-teal-50/40 dark:bg-[#020808]">
            {sidebarOpen && (
                <button
                    type="button"
                    aria-label="Fechar menu"
                    className="fixed inset-0 z-40 bg-teal-950/40 md:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            <aside
                className={`fixed inset-y-0 left-0 z-50 flex w-[min(20rem,85vw)] flex-col border-r border-teal-100 bg-white transition-transform duration-200 md:static md:z-auto md:w-80 md:translate-x-0 dark:border-white/10 dark:bg-[#020808] ${
                    sidebarOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                <div className="border-b border-teal-100 p-4 dark:border-white/10">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <img
                                src="/favicon.svg"
                                alt=""
                                width={32}
                                height={32}
                                className="h-8 w-8 shrink-0"
                            />
                            <h1 className="font-display text-xl font-semibold tracking-tight text-teal-900 dark:text-teal-100">
                                Memora
                            </h1>
                        </div>
                        <div className="flex items-center gap-1">
                            <ThemeToggle />
                            <button
                                type="button"
                                onClick={logout}
                                aria-label="Sair"
                                title="Sair"
                                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-teal-800 transition hover:bg-teal-50 hover:text-teal-950 dark:text-teal-200 dark:hover:bg-white/[0.06] dark:hover:text-teal-50"
                            >
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="h-5 w-5"
                                    aria-hidden="true"
                                >
                                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                                    <polyline points="16 17 21 12 16 7" />
                                    <line x1="21" y1="12" x2="9" y2="12" />
                                </svg>
                            </button>
                        </div>
                    </div>
                    <p className="mt-2 text-sm text-gray-500 dark:text-teal-300/70">
                        Olá, {user?.firstName}!
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleNewConversation}
                    className="mx-4 mt-4 rounded-lg bg-teal-700 px-4 py-2 text-white transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                    + Nova Conversa
                </button>

                <div className="px-4 py-3">
                    <label className="sr-only" htmlFor="conversation-search">
                        Buscar conversas
                    </label>
                    <input
                        id="conversation-search"
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Buscar conversas..."
                        className="w-full rounded-xl border border-teal-100 bg-teal-50/40 px-3 py-2 text-sm text-teal-950 placeholder:text-gray-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30 dark:border-white/10 dark:bg-[#0a1414] dark:text-teal-50 dark:placeholder:text-teal-400/60 dark:focus:border-teal-500 dark:focus:ring-teal-500/30"
                    />
                </div>

                <div className="flex-1 overflow-y-auto">
                    {loading && !conversations.length ? (
                        <div className="mt-4 text-center text-gray-500 dark:text-teal-300/70">
                            Carregando...
                        </div>
                    ) : filteredConversations.length === 0 ? (
                        <div className="mt-4 px-4 text-center text-sm text-gray-500 dark:text-teal-300/70">
                            {normalizedSearch
                                ? 'Nenhuma conversa encontrada.'
                                : 'Nenhuma conversa ainda.'}
                        </div>
                    ) : (
                        filteredConversations.map((conv) => (
                            <div
                                key={conv.id}
                                onClick={() => openConversation(conv.id)}
                                onAnimationEnd={() => {
                                    if (!freshConversationIds.has(conv.id)) return;
                                    setFreshConversationIds((prev) => {
                                        const next = new Set(prev);
                                        next.delete(conv.id);
                                        return next;
                                    });
                                }}
                                className={`group flex cursor-pointer items-start gap-2 border-b border-teal-50 p-4 transition hover:bg-teal-50/60 dark:border-white/5 dark:hover:bg-white/[0.04] ${
                                    currentConversation === conv.id
                                        ? 'border-l-4 border-l-teal-700 bg-teal-50 dark:border-l-teal-400 dark:bg-white/[0.06]'
                                        : ''
                                } ${freshConversationIds.has(conv.id) ? 'sidebar-conv-enter' : ''}`}
                            >
                                <div className="min-w-0 flex-1">
                                    <div className="truncate font-medium text-teal-950 dark:text-teal-50">
                                        {conv.title || 'Nova conversa'}
                                    </div>
                                    {conv.lastMessage && (
                                        <div className="markdown-preview mt-1 text-gray-500 dark:text-teal-300/70">
                                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                                {conv.lastMessage}
                                            </ReactMarkdown>
                                        </div>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    aria-label={`Excluir ${conv.title || 'conversa'}`}
                                    title="Excluir"
                                    onClick={(event) =>
                                        askDeleteConversation(event, conv.id)
                                    }
                                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-teal-800/50 transition hover:bg-red-50 hover:text-red-600 dark:text-teal-400/50 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 md:opacity-0 md:group-hover:opacity-100"
                                >
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        className="h-4 w-4"
                                        aria-hidden="true"
                                    >
                                        <polyline points="3 6 5 6 21 6" />
                                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                        <path d="M10 11v6" />
                                        <path d="M14 11v6" />
                                        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                                    </svg>
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-center gap-3 border-b border-teal-100 bg-white px-3 py-3 md:px-4 dark:border-white/10 dark:bg-[#020808]">
                    <button
                        type="button"
                        onClick={() => setSidebarOpen(true)}
                        aria-label="Abrir conversas"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-teal-800 transition hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-white/[0.06] md:hidden"
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            className="h-5 w-5"
                            aria-hidden="true"
                        >
                            <line x1="4" y1="7" x2="20" y2="7" />
                            <line x1="4" y1="12" x2="20" y2="12" />
                            <line x1="4" y1="17" x2="20" y2="17" />
                        </svg>
                    </button>
                    <h2 className="font-display min-w-0 flex-1 truncate text-lg font-semibold tracking-tight text-teal-900 dark:text-teal-100">
                        {conversationTitle}
                    </h2>
                </div>

                <div className="flex-1 overflow-y-auto">
                    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
                        {loading && !messages.length ? (
                            <div className="text-center text-gray-500 dark:text-teal-300/70">
                                Carregando mensagens...
                            </div>
                        ) : messages.length === 0 ? (
                            <div className="mt-10 text-center text-gray-500 dark:text-teal-300/70">
                                <img
                                    src="/favicon.svg"
                                    alt=""
                                    width={48}
                                    height={48}
                                    className="mx-auto mb-4 h-12 w-12 opacity-80"
                                />
                                <p className="font-display text-teal-900 dark:text-teal-100">
                                    Envie uma mensagem para começar!
                                </p>
                                <p className="mt-2 text-sm">
                                    O Memora lembra do contexto da conversa.
                                </p>
                            </div>
                        ) : (
                            messages.map((msg) => (
                                <div
                                    key={msg.id}
                                    className={`flex ${
                                        msg.role === 'user' ? 'justify-end' : 'justify-start'
                                    }`}
                                >
                                    <div
                                        className={`max-w-[min(100%,36rem)] rounded-2xl px-4 py-2.5 ${
                                            msg.role === 'user'
                                                ? 'bg-teal-700 text-white dark:bg-teal-600'
                                                : 'border border-teal-100 bg-white text-gray-800 dark:border-white/10 dark:bg-[#0a1414] dark:text-teal-50'
                                        }`}
                                    >
                                        {msg.role === 'assistant' ? (
                                            <div className="markdown">
                                                {msg.content ? (
                                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                                        {msg.content}
                                                    </ReactMarkdown>
                                                ) : null}
                                                {sending &&
                                                    msg.id.startsWith('temp-assistant-') && (
                                                        <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-teal-700 align-text-bottom dark:bg-teal-300" />
                                                    )}
                                            </div>
                                        ) : (
                                            <p className="whitespace-pre-wrap">{msg.content}</p>
                                        )}
                                        <div
                                            className={`mt-1 text-xs ${
                                                msg.role === 'user'
                                                    ? 'text-teal-100'
                                                    : 'text-gray-400 dark:text-teal-400/70'
                                            }`}
                                        >
                                            {new Date(msg.createdAt).toLocaleTimeString()}
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                        <div ref={messagesEndRef} />
                    </div>
                </div>

                <form
                    onSubmit={handleSendMessage}
                    className="border-t border-teal-100 bg-white dark:border-white/10 dark:bg-[#020808]"
                >
                    <div className="mx-auto w-full max-w-3xl px-4 py-3">
                        <div className="flex items-end gap-2 rounded-2xl border border-teal-100 bg-teal-50/40 px-3 py-2 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/30 dark:border-white/10 dark:bg-[#0a1414] dark:focus-within:border-teal-500 dark:focus-within:ring-teal-500/30">
                            <textarea
                                ref={inputRef}
                                rows={1}
                                value={inputMessage}
                                onChange={(e) => {
                                    setInputMessage(e.target.value);
                                    resizeInput();
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        e.currentTarget.form?.requestSubmit();
                                    }
                                }}
                                placeholder="Digite sua mensagem..."
                                disabled={sending}
                                className="max-h-40 min-h-[44px] flex-1 resize-none bg-transparent px-1 py-2.5 text-base leading-6 text-teal-950 placeholder:text-gray-400 focus:outline-none disabled:opacity-60 dark:text-teal-50 dark:placeholder:text-teal-400/60"
                            />
                            <button
                                type="submit"
                                disabled={sending || !inputMessage.trim()}
                                aria-label="Enviar"
                                title="Enviar"
                                className="mb-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-teal-600 dark:hover:bg-teal-500"
                            >
                                <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="h-5 w-5"
                                    aria-hidden="true"
                                >
                                    <path d="M22 2L11 13" />
                                    <path d="M22 2L15 22l-4-9-9-4 20-7z" />
                                </svg>
                            </button>
                        </div>
                        <p className="mt-2 text-center text-xs text-gray-400 dark:text-teal-400/60">
                            Enter envia · Shift+Enter quebra linha
                        </p>
                    </div>
                </form>
            </div>

            {deleteTarget && (
                <div className="dialog-backdrop fixed inset-0 z-[60] flex items-end justify-center bg-teal-950/30 p-4 sm:items-center dark:bg-black/70">
                    <button
                        type="button"
                        aria-label="Fechar"
                        className="absolute inset-0"
                        onClick={closeDeleteModal}
                    />
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-dialog-title"
                        aria-describedby="delete-dialog-desc"
                        className="dialog-panel relative w-full max-w-sm rounded-2xl border border-teal-100 bg-white px-8 py-5 dark:border-white/10 dark:bg-[#020808]"
                    >
                        <h3
                            id="delete-dialog-title"
                            className="font-display text-lg font-semibold tracking-tight text-teal-950 dark:text-teal-50"
                        >
                            Excluir conversa?
                        </h3>
                        <p
                            id="delete-dialog-desc"
                            className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-teal-200/80"
                        >
                            “{deleteTarget.title}” será removida com todo o histórico. Isso não
                            pode ser desfeito.
                        </p>
                        {deleteError && (
                            <p className="mt-3 text-sm text-rose-700 dark:text-rose-400">
                                {deleteError}
                            </p>
                        )}
                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={closeDeleteModal}
                                disabled={deleting}
                                className="rounded-lg px-3 py-1.5 text-sm text-teal-800 transition hover:bg-teal-50 disabled:opacity-50 dark:text-teal-200 dark:hover:bg-white/[0.06]"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={confirmDeleteConversation}
                                disabled={deleting}
                                className="rounded-lg px-3 py-1.5 text-sm text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                            >
                                {deleting ? 'Excluindo...' : 'Excluir'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ChatPage;