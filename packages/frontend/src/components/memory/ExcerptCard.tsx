import type { MemoryExcerpt } from '../../pages/chat/types';
import { SimilarityBar } from './SimilarityBar';

interface ExcerptCardProps {
  excerpt: MemoryExcerpt;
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

export function ExcerptCard({ excerpt }: ExcerptCardProps) {
  const createdAt = new Date(excerpt.createdAt);

  return (
    <article className="rounded-xl border border-teal-100 bg-white p-3 dark:border-white/10 dark:bg-[#0a1414]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800 dark:bg-white/[0.06] dark:text-teal-200">
          {excerpt.role === 'user' ? 'Você' : 'Memora'}
        </span>
        <time
          dateTime={excerpt.createdAt}
          title={createdAt.toLocaleString('pt-BR')}
          className="text-xs text-teal-800/70 dark:text-teal-300/70"
        >
          {formatRelativeDate(excerpt.createdAt)}
        </time>
      </div>
      <p className="line-clamp-4 text-sm text-teal-950 dark:text-teal-50">
        {excerpt.snippet}
      </p>
      <div className="mt-3">
        <SimilarityBar value={excerpt.similarity} />
      </div>
    </article>
  );
}
