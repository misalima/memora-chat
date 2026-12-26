import { useEffect, useMemo, useRef, useState } from 'react';
import type { UserMemoryCategory } from '../../pages/chat/types';
import type { SavedMemory } from '../../services/memory/userMemoryService';
import { CATEGORY_LABELS } from './categoryLabels';
import { ConfirmClearMemoriesDialog } from './ConfirmClearMemoriesDialog';
import { SavedMemoryItem } from './SavedMemoryItem';
import {
  normalizeSearch,
  USER_MEMORY_CATEGORIES,
} from './savedMemoryFilters';

interface SavedMemoriesDialogProps {
  open: boolean;
  memories: SavedMemory[];
  loading: boolean;
  error: string;
  actionError: string;
  liveMessage: string;
  onClearLiveMessage: () => void;
  onClose: () => void;
  onRetry: () => void;
  onEdit: (
    id: string,
    data: { content?: string; category?: UserMemoryCategory },
  ) => Promise<unknown>;
  onDelete: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
}

const FILTERS: Array<{ id: 'all' | UserMemoryCategory; label: string }> = [
  { id: 'all', label: 'Todas' },
  ...USER_MEMORY_CATEGORIES.map((id) => ({
    id,
    label: CATEGORY_LABELS[id],
  })),
];

export function SavedMemoriesDialog({
  open,
  memories,
  loading,
  error,
  actionError,
  liveMessage,
  onClearLiveMessage,
  onClose,
  onRetry,
  onEdit,
  onDelete,
  onClearAll,
}: SavedMemoriesDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | UserMemoryCategory>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!liveMessage) return;
    const timer = window.setTimeout(() => onClearLiveMessage(), 4000);
    return () => window.clearTimeout(timer);
  }, [liveMessage, onClearLiveMessage]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (confirmClear) {
          setConfirmClear(false);
          return;
        }
        onClose();
      }

      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, confirmClear]);

  const filtered = useMemo(() => {
    const normalized = normalizeSearch(query);
    return memories.filter((memory) => {
      if (category !== 'all' && memory.category !== category) return false;
      if (!normalized) return true;
      return normalizeSearch(memory.content).includes(normalized);
    });
  }, [memories, query, category]);

  if (!open) return null;

  return (
    <>
      <div className="dialog-backdrop fixed inset-0 z-[60] flex items-end justify-center bg-teal-950/30 p-4 sm:items-center dark:bg-black/70">
        <button
          type="button"
          aria-label="Fechar memórias salvas"
          className="absolute inset-0"
          onClick={onClose}
        />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="saved-memories-title"
          className="dialog-panel relative flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-teal-100 bg-white dark:border-white/10 dark:bg-[#020808]"
        >
          <div className="flex items-start justify-between gap-3 border-b border-teal-100 px-5 py-4 dark:border-white/10">
            <div>
              <h2
                id="saved-memories-title"
                className="font-display text-lg font-semibold tracking-tight text-teal-950 dark:text-teal-50"
              >
                Memórias salvas
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-gray-600 dark:text-teal-200/80">
                O Memora guarda fatos duráveis que você conta nas conversas e
                usa em chats futuros. Você pode editar ou apagar qualquer um.
              </p>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Fechar memórias salvas"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-teal-800 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-white/[0.06]"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <div className="space-y-3 border-b border-teal-100 px-5 py-3 dark:border-white/10">
            <label className="sr-only" htmlFor="memory-search">
              Buscar memórias
            </label>
            <input
              id="memory-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar memórias..."
              className="w-full rounded-xl border border-teal-100 bg-teal-50/40 px-3 py-2 text-sm text-teal-950 placeholder:text-gray-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30 dark:border-white/10 dark:bg-[#0a1414] dark:text-teal-50 dark:placeholder:text-teal-400/60"
            />
            <div className="flex flex-wrap gap-2">
              {FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={category === filter.id}
                  onClick={() => setCategory(filter.id)}
                  className={`rounded-full px-2.5 py-1 text-xs ${
                    category === filter.id
                      ? 'bg-teal-700 text-white dark:bg-teal-600'
                      : 'bg-teal-50 text-teal-800 dark:bg-white/[0.06] dark:text-teal-200'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            <div aria-live="polite" className="sr-only">
              {liveMessage}
            </div>
            {actionError && (
              <p className="mb-3 text-sm text-rose-700 dark:text-rose-400">
                {actionError}
              </p>
            )}
            {liveMessage && (
              <p className="mb-3 text-sm text-teal-800 dark:text-teal-200">
                {liveMessage}
              </p>
            )}
            {loading ? (
              <p className="text-sm text-teal-800/80 dark:text-teal-300/70">
                Carregando memórias...
              </p>
            ) : error ? (
              <div className="text-center">
                <p className="text-sm text-rose-700 dark:text-rose-400">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-3 rounded-lg bg-teal-700 px-3 py-1.5 text-sm text-white hover:bg-teal-800 dark:bg-teal-600"
                >
                  Tentar de novo
                </button>
              </div>
            ) : memories.length === 0 ? (
              <div className="flex flex-col items-center px-4 py-8 text-center">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-10 w-10 text-teal-700/70 dark:text-teal-300/70"
                  aria-hidden="true"
                >
                  <path d="M12 2a7 7 0 0 0-7 7c0 3.5 2.5 6.4 5.8 7l.2 4h2l.2-4A7 7 0 0 0 12 2z" />
                  <path d="M9 22h6" />
                </svg>
                <h3 className="mt-3 font-display text-base font-semibold text-teal-950 dark:text-teal-50">
                  Nenhuma memória salva ainda
                </h3>
                <p className="mt-2 max-w-sm text-sm text-teal-800/80 dark:text-teal-300/70">
                  Conte algo sobre você, como sua stack, seus projetos ou como
                  prefere as respostas. O Memora guarda o que for durável e usa
                  em outras conversas.
                </p>
              </div>
            ) : filtered.length === 0 ? (
              <p className="text-sm text-teal-800/80 dark:text-teal-300/70">
                Nenhuma memória encontrada.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {filtered.map((memory) => (
                  <SavedMemoryItem
                    key={memory.id}
                    memory={memory}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-teal-100 px-5 py-3 dark:border-white/10">
            <button
              type="button"
              disabled={memories.length === 0}
              onClick={() => setConfirmClear(true)}
              className="rounded-lg px-3 py-1.5 text-sm text-rose-700 transition hover:bg-rose-50 disabled:opacity-40 dark:text-rose-400 dark:hover:bg-rose-950/50"
            >
              Limpar tudo
            </button>
          </div>
        </div>
      </div>

      {confirmClear && (
        <ConfirmClearMemoriesDialog
          count={memories.length}
          clearing={clearing}
          onClose={() => setConfirmClear(false)}
          onConfirm={() => {
            setClearing(true);
            void onClearAll()
              .then(() => setConfirmClear(false))
              .finally(() => setClearing(false));
          }}
        />
      )}
    </>
  );
}
