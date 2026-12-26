import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Conversation } from '../../pages/chat/types';
import { groupConversations } from '../../pages/chat/groupConversations';
import type { SettingsTab } from '../settings/settingsTypes';
import { ProfileMenu } from './ProfileMenu';
import { SidebarSkeleton } from './SidebarSkeleton';

interface ConversationSidebarProps {
  open: boolean;
  firstName?: string;
  lastName?: string;
  email?: string;
  loading: boolean;
  conversations: Conversation[];
  currentConversationId: string | null;
  freshIds: Set<string>;
  onClose: () => void;
  onNew: () => void;
  onOpen: (id: string) => void;
  onAskDelete: (event: React.MouseEvent, id: string) => void;
  onFreshEnd: (id: string) => void;
  onOpenSettings: (tab: SettingsTab) => void;
}

export function ConversationSidebar({
  open,
  firstName,
  lastName,
  email,
  loading,
  conversations,
  currentConversationId,
  freshIds,
  onClose,
  onNew,
  onOpen,
  onAskDelete,
  onFreshEnd,
  onOpenSettings,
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
        </div>

        <button
          type="button"
          onClick={onNew}
          className="mx-4 mt-4 inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 active:bg-teal-900 active:hover:bg-teal-900 dark:bg-teal-600 dark:hover:bg-teal-500 dark:active:bg-teal-800 dark:active:hover:bg-teal-800"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 shrink-0"
            aria-hidden="true"
          >
            <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.4 2.6a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4Z" />
          </svg>
          Novo Chat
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
                          {conv.title || 'Novo Chat'}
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
          <ProfileMenu
            firstName={firstName}
            lastName={lastName}
            email={email}
            onOpenSettings={(tab) => {
              onClose();
              onOpenSettings(tab);
            }}
          />
        </div>
      </aside>
    </>
  );
}
