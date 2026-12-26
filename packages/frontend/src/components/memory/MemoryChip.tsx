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

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label="Ver o que o Memora lembrou para esta resposta"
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
        <path d="M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3z" />
        <path d="M18.5 14.5l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7.7-2.1z" />
      </svg>
      {label}
    </button>
  );
}
