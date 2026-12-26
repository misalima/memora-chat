import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ThemeToggle } from '../ThemeToggle';
import { logout } from '../../services/auth/authService';
import type { Conversation } from '../../pages/chat/types';
import { groupConversations } from '../../pages/chat/groupConversations';
import { SidebarSkeleton } from './SidebarSkeleton';

interface ConversationSidebarProps {
  open: boolean;
  firstName?: string;
  loading: boolean;
  conversations: Conversation[];
  currentConversationId: string | null;
  freshIds: Set<string>;
  memoryCount: number;
  onClose: () => void;
  onNew: () => void;
  onOpen: (id: string) => void;
  onAskDelete: (event: React.MouseEvent, id: string) => void;
  onFreshEnd: (id: string) => void;
  onOpenMemories: (trigger: HTMLButtonElement) => void;
}

export function ConversationSidebar({
  open,
  firstName,
  loading,
  conversations,
  currentConversationId,
  freshIds,
  memoryCount,
  onClose,
  onNew,
  onOpen,
  onAskDelete,
  onFreshEnd,
  onOpenMemories,
}: ConversationSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filtered = normalizedSearch
    ? conversations.filter((conv) => {
        const title = (conv.title || '').toLowerCase();
        const preview = (conv.lastMessage || '').toLowerCase();
        return (
          title.includes(normalizedSearch) || preview.includes(normalizedSearch)
        );
      })
    : conversations;
  const groups = groupConversations(filtered);

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Fechar menu"
          className="fixed inset-0 z-40 bg-teal-950/40 md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[min(20rem,85vw)] flex-col border-r border-teal-100 bg-white transition-transform duration-200 md:static md:z-auto md:w-80 md:translate-x-0 dark:border-white/10 dark:bg-[#020808] ${
          open ? 'translate-x-0' : '-translate-x-full'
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
            Olá, {firstName}!
          </p>
        </div>

        <button
          type="button"
          onClick={onNew}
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
            <SidebarSkeleton />
          ) : filtered.length === 0 ? (
            <div className="mt-4 px-4 text-center text-sm text-gray-500 dark:text-teal-300/70">
              {normalizedSearch
                ? 'Nenhuma conversa encontrada.'
                : 'Nenhuma conversa ainda.'}
            </div>
          ) : (
            groups.map((group) => (
              <section key={group.label}>
                <h2 className="px-4 pt-4 pb-1 text-xs font-medium uppercase tracking-wide text-teal-800/60 dark:text-teal-400/60">
                  {group.label}
                </h2>
                {group.items.map((conv) => (
                  <div
                    key={conv.id}
                    onAnimationEnd={() => onFreshEnd(conv.id)}
                    className={`group relative border-b border-teal-50 transition hover:bg-teal-50/60 dark:border-white/5 dark:hover:bg-white/[0.04] ${
                      currentConversationId === conv.id
                        ? 'bg-teal-50 dark:bg-white/[0.06]'
                        : ''
                    } ${freshIds.has(conv.id) ? 'sidebar-conv-enter' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpen(conv.id)}
                      aria-current={
                        currentConversationId === conv.id ? 'page' : undefined
                      }
                      className="flex w-full items-start gap-2 p-4 pr-12 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600/40"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium text-teal-950 dark:text-teal-50">
                          {conv.title || 'Nova conversa'}
                        </div>
                        {conv.lastMessage && (
                          <div className="markdown-preview mt-1 text-teal-800/70 dark:text-teal-300/70">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {conv.lastMessage}
                            </ReactMarkdown>
                          </div>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Excluir ${conv.title || 'conversa'}`}
                      title="Excluir"
                      onClick={(event) => onAskDelete(event, conv.id)}
                      className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-lg text-teal-800/50 transition hover:bg-red-50 hover:text-red-600 dark:text-teal-400/50 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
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
                ))}
              </section>
            ))
          )}
        </div>

        <div className="border-t border-teal-100 p-3 dark:border-white/10">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={(event) => {
              onClose();
              onOpenMemories(event.currentTarget);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-teal-900 transition hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/40 dark:text-teal-100 dark:hover:bg-white/[0.06]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 shrink-0"
              aria-hidden="true"
            >
              <path d="M12 2a7 7 0 0 0-7 7c0 3.5 2.5 6.4 5.8 7l.2 4h2l.2-4A7 7 0 0 0 12 2z" />
              <path d="M9 22h6" />
            </svg>
            <span className="flex-1">Memórias</span>
            {memoryCount > 0 && (
              <span className="rounded-full bg-teal-50 px-2 text-xs text-teal-800 dark:bg-white/[0.06] dark:text-teal-200">
                {memoryCount}
              </span>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
