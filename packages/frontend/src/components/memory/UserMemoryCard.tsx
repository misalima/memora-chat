import type { MemoryUserFact } from '../../pages/chat/types';
import { CATEGORY_LABELS } from './categoryLabels';
import { SimilarityBar } from './SimilarityBar';

interface UserMemoryCardProps {
  memory: MemoryUserFact;
}

export function UserMemoryCard({ memory }: UserMemoryCardProps) {
  return (
    <article className="rounded-xl border border-teal-100 bg-white p-3 dark:border-white/10 dark:bg-[#0a1414]">
      <div className="mb-2">
        <span className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800 dark:border-white/10 dark:bg-white/[0.06] dark:text-teal-200">
          {CATEGORY_LABELS[memory.category]}
        </span>
      </div>
      <p className="text-sm text-teal-950 dark:text-teal-50">{memory.content}</p>
      {memory.similarity !== undefined && (
        <div className="mt-3">
          <SimilarityBar value={memory.similarity} />
        </div>
      )}
    </article>
  );
}
