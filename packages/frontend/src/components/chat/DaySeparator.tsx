import { daySeparatorLabel } from './dayLabels';

interface DaySeparatorProps {
  date: Date;
}

export function DaySeparator({ date }: DaySeparatorProps) {
  return (
    <div className="flex items-center gap-3 py-1" role="separator">
      <div className="h-px flex-1 bg-teal-100 dark:bg-white/10" />
      <time
        dateTime={date.toISOString()}
        className="text-xs font-medium text-teal-800/70 dark:text-teal-300/70"
      >
        {daySeparatorLabel(date)}
      </time>
      <div className="h-px flex-1 bg-teal-100 dark:bg-white/10" />
    </div>
  );
}
