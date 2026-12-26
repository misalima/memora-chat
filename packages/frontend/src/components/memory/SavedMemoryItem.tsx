import { useState } from 'react';
import type { UserMemoryCategory } from '../../pages/chat/types';
import type { SavedMemory } from '../../services/memory/userMemoryService';
import { CATEGORY_LABELS } from './categoryLabels';
import { USER_MEMORY_CATEGORIES } from './savedMemoryFilters';

interface SavedMemoryItemProps {
  memory: SavedMemory;
  onEdit: (
    id: string,
    data: { content?: string; category?: UserMemoryCategory },
  ) => Promise<unknown>;
  onDelete: (id: string) => Promise<void>;
}

function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  const diffMs = date.getTime() - Date.now();
  const diffMinutes = Math.round(diffMs / 60000);
  const formatter = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });

  if (Math.abs(diffMinutes) < 60) {
    return formatter.format(diffMinutes, 'minute');
  }
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) {
    return formatter.format(diffHours, 'hour');
  }
  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 30) {
    return formatter.format(diffDays, 'day');
  }
  const diffMonths = Math.round(diffDays / 30);
  return formatter.format(diffMonths, 'month');
}

export function SavedMemoryItem({
  memory,
  onEdit,
  onDelete,
}: SavedMemoryItemProps) {
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState(memory.content);
  const [category, setCategory] = useState(memory.category);
  const [saving, setSaving] = useState(false);
  const preview = memory.content.slice(0, 40);

  const startEdit = () => {
    setContent(memory.content);
    setCategory(memory.category);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setContent(memory.content);
    setCategory(memory.category);
  };

  const save = async () => {
    const trimmed = content.trim();
    if (!trimmed || trimmed.length > 240) return;
    setSaving(true);
    try {
      await onEdit(memory.id, { content: trimmed, category });
      setEditing(false);
    } catch {
      // parent surfaces the error
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <li className="rounded-xl border border-teal-100 bg-white p-3 dark:border-white/10 dark:bg-[#0a1414]">
        <label className="sr-only" htmlFor={`edit-memory-${memory.id}`}>
          Editar memória
        </label>
        <textarea
          id={`edit-memory-${memory.id}`}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              cancelEdit();
            }
          }}
          rows={3}
          maxLength={240}
          className="w-full rounded-lg border border-teal-100 bg-teal-50/40 px-3 py-2 text-sm text-teal-950 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30 dark:border-white/10 dark:bg-[#020808] dark:text-teal-50"
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as UserMemoryCategory)
            }
            aria-label="Categoria da memória"
            className="rounded-lg border border-teal-100 bg-white px-2 py-1.5 text-sm text-teal-900 dark:border-white/10 dark:bg-[#020808] dark:text-teal-100"
          >
            {USER_MEMORY_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {CATEGORY_LABELS[value]}
              </option>
            ))}
          </select>
          <span className="text-xs text-teal-800/70 dark:text-teal-400/70">
            {content.trim().length}/240
          </span>
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              onClick={cancelEdit}
              className="rounded-lg px-3 py-1.5 text-sm text-teal-800 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-white/[0.06]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={
                saving || !content.trim() || content.trim().length > 240
              }
              className="rounded-lg bg-teal-700 px-3 py-1.5 text-sm text-white hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </div>
      </li>
    );
  }

  return (
    <li className="group rounded-xl border border-teal-100 bg-white p-3 dark:border-white/10 dark:bg-[#0a1414]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <span className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800 dark:border-white/10 dark:bg-white/[0.06] dark:text-teal-200">
            {CATEGORY_LABELS[memory.category]}
          </span>
          <p className="mt-2 text-sm text-teal-950 dark:text-teal-50">
            {memory.content}
          </p>
          <p className="mt-2 text-xs text-teal-800/70 dark:text-teal-400/70">
            {memory.sourceConversationTitle
              ? `Da conversa: ${memory.sourceConversationTitle}`
              : 'Conversa apagada'}
            {' · '}
            <time dateTime={memory.updatedAt}>
              {formatRelativeDate(memory.updatedAt)}
            </time>
          </p>
        </div>
        <div className="flex shrink-0 gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
          <button
            type="button"
            onClick={startEdit}
            aria-label={`Editar memória: ${preview}`}
            className="rounded-lg px-2 py-1 text-xs text-teal-800 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-white/[0.06]"
          >
            Editar
          </button>
          <button
            type="button"
            onClick={() => void onDelete(memory.id)}
            aria-label={`Apagar memória: ${preview}`}
            className="rounded-lg px-2 py-1 text-xs text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
          >
            Apagar
          </button>
        </div>
      </div>
    </li>
  );
}
