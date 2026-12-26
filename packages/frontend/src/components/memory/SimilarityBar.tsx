interface SimilarityBarProps {
  /** 0 a 1 */
  value: number;
}

export function SimilarityBar({ value }: SimilarityBarProps) {
  const percent = Math.round(value * 100);

  return (
    <div className="flex items-center gap-2">
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label="Similaridade"
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-teal-100 dark:bg-white/10"
      >
        <div
          className="h-full rounded-full bg-teal-600 dark:bg-teal-400"
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="w-9 text-right text-xs tabular-nums text-teal-800 dark:text-teal-200">
        {percent}%
      </span>
    </div>
  );
}
