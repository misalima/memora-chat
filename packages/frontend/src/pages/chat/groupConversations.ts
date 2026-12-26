import type { Conversation } from './types';

export type ConversationGroupLabel =
  'Hoje' | 'Ontem' | 'Últimos 7 dias' | 'Anteriores';

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function groupLabel(updatedAt: string, now: Date): ConversationGroupLabel {
  const today = startOfDay(now).getTime();
  const target = startOfDay(new Date(updatedAt)).getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  if (target === today) return 'Hoje';
  if (target === today - dayMs) return 'Ontem';
  if (target >= today - 7 * dayMs) return 'Últimos 7 dias';
  return 'Anteriores';
}

export function groupConversations(
  conversations: Conversation[],
  now = new Date(),
): { label: ConversationGroupLabel; items: Conversation[] }[] {
  const order: ConversationGroupLabel[] = [
    'Hoje',
    'Ontem',
    'Últimos 7 dias',
    'Anteriores',
  ];
  const buckets = new Map<ConversationGroupLabel, Conversation[]>(
    order.map((label) => [label, []]),
  );

  for (const conversation of conversations) {
    const label = groupLabel(conversation.updatedAt, now);
    buckets.get(label)?.push(conversation);
  }

  return order
    .map((label) => ({ label, items: buckets.get(label) ?? [] }))
    .filter((group) => group.items.length > 0);
}
