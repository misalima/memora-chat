export const USER_MEMORY_CATEGORIES = [
  'preference',
  'profile',
  'project',
  'context',
] as const;

export type UserMemoryCategory = (typeof USER_MEMORY_CATEGORIES)[number];

export function isUserMemoryCategory(
  value: unknown,
): value is UserMemoryCategory {
  return (
    typeof value === 'string' &&
    (USER_MEMORY_CATEGORIES as readonly string[]).includes(value)
  );
}

/** Fato usado no prompt e enviado no evento SSE `memory`. */
export interface RetrievedUserMemory {
  id: string;
  content: string;
  category: UserMemoryCategory;
  /** presente só quando veio da busca por similaridade */
  similarity?: number;
  updatedAt: Date;
}

export type MemoryOperation =
  | { action: 'add'; content: string; category: UserMemoryCategory }
  | {
      action: 'update';
      targetId: string;
      content: string;
      category?: UserMemoryCategory;
    }
  | { action: 'delete'; targetId: string };
