import type { MouseEvent } from 'react';
import type { MemoryMeta } from '../../pages/chat/types';
import { memoryChipLabel } from './memoryChipLabel';

interface MemoryChipProps {
  memory: MemoryMeta;
  active: boolean;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}

export function MemoryChip({ memory, active, onClick }: MemoryChipProps) {
  const label = memoryChipLabel(memory);
  const excerptCount = memory.excerpts.length;
  const details = [
    excerptCount > 0
      ? `${excerptCount} ${excerptCount === 1 ? 'trecho' : 'trechos'}`
      : null,
    memory.summaryUsed ? 'resumo ativo' : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={`Ver contexto usado nesta resposta: ${details}`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs text-teal-800 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-white/[0.06] ${
        active
          ? 'border-teal-200 bg-teal-50 dark:border-white/10 dark:bg-white/[0.06]'
          : 'border-teal-100 dark:border-white/10'
      }`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3.5 w-3.5"
        aria-hidden="true"
      >
        <polygon points="12 2 2 7 12 12 22 7 12 2" />
        <polyline points="2 17 12 22 22 17" />
        <polyline points="2 12 12 17 22 12" />
      </svg>
      {label}
    </button>
  );
}
