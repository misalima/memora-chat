import type { UserMemoryCategory } from '../../pages/chat/types';

export const USER_MEMORY_CATEGORIES: UserMemoryCategory[] = [
  'preference',
  'profile',
  'project',
  'context',
];

export function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
