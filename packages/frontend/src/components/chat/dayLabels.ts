function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function daySeparatorLabel(date: Date, now = new Date()): string {
  const today = startOfDay(now).getTime();
  const target = startOfDay(date).getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  if (target === today) return 'Hoje';
  if (target === today - dayMs) return 'Ontem';
  return date.toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
  });
}

export function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
