import { useMemo, useState } from 'react';
import type { UserMemoryCategory } from '../../pages/chat/types';
import type { SavedMemory } from '../../services/memory/userMemoryService';
import { CATEGORY_LABELS } from './categoryLabels';
import { ConfirmClearMemoriesDialog } from './ConfirmClearMemoriesDialog';
import { SavedMemoryItem } from './SavedMemoryItem';
import {
  normalizeSearch,
  USER_MEMORY_CATEGORIES,
} from './savedMemoryFilters';

interface SavedMemoriesPanelProps {
  memories: SavedMemory[];
  loading: boolean;
  error: string;
  actionError: string;
  liveMessage: string;
  memoryEnabled?: boolean;
  onClearLiveMessage: () => void;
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

export function SavedMemoriesPanel({
  memories,
  loading,
  error,
  actionError,
  liveMessage,
  memoryEnabled = true,
  onClearLiveMessage,
  onRetry,
  onEdit,
  onDelete,
  onClearAll,
}: SavedMemoriesPanelProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | UserMemoryCategory>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const filtered = useMemo(() => {
    const normalized = normalizeSearch(query);
    return memories.filter((memory) => {
      if (category !== 'all' && memory.category !== category) return false;
      if (!normalized) return true;
      return normalizeSearch(memory.content).includes(normalized);
    });
  }, [memories, query, category]);

  return (
    <div className="flex flex-col gap-3">
      {!memoryEnabled && memories.length > 0 && (
        <p className="rounded-xl border border-amber-200/80 bg-amber-50/80 px-3 py-2 text-sm text-amber-950 dark:border-amber-500/20 dark:bg-amber-950/30 dark:text-amber-100">
          As memórias salvas estão pausadas. Elas continuam aqui, mas o Memora
          não as usa até você ligar de novo.
        </p>
      )}

      <div className="space-y-3">
        <label className="sr-only" htmlFor="memory-search-panel">
          Buscar memórias
        </label>
        <input
          id="memory-search-panel"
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

      <div aria-live="polite" className="sr-only">
        {liveMessage}
      </div>
      {actionError && (
        <p className="text-sm text-rose-700 dark:text-rose-400">{actionError}</p>
      )}
      {liveMessage && (
        <p className="text-sm text-teal-800 dark:text-teal-200">{liveMessage}</p>
      )}

      {loading ? (
        <p className="text-sm text-teal-800/80 dark:text-teal-300/70">
          Carregando memórias...
        </p>
      ) : error ? (
        <div className="text-center">
          <p className="text-sm text-rose-700 dark:text-rose-400">{error}</p>
          <button
            type="button"
            onClick={() => {
              onClearLiveMessage();
              onRetry();
            }}
            className="mt-3 rounded-lg bg-teal-700 px-3 py-1.5 text-sm text-white hover:bg-teal-800 dark:bg-teal-600"
          >
            Tentar de novo
          </button>
        </div>
      ) : memories.length === 0 ? (
        <div className="flex flex-col items-center px-2 py-6 text-center">
          <h3 className="font-display text-base font-semibold text-teal-950 dark:text-teal-50">
            Nenhuma memória salva ainda
          </h3>
          <p className="mt-2 max-w-sm text-sm text-teal-800/80 dark:text-teal-300/70">
            Conte algo sobre você, como seu trabalho, seus projetos ou como
            prefere as respostas. O Memora lembra e usa em outras conversas.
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

      <div className="pt-1">
        <button
          type="button"
          disabled={memories.length === 0}
          onClick={() => setConfirmClear(true)}
          className="rounded-lg px-3 py-1.5 text-sm text-rose-700 transition hover:bg-rose-50 disabled:opacity-40 dark:text-rose-400 dark:hover:bg-rose-950/50"
        >
          Limpar tudo
        </button>
      </div>

      {confirmClear && (
        <ConfirmClearMemoriesDialog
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
    </div>
  );
}
