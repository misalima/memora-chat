import { USER_MEMORY_LIMITS } from './user-memory.constants';
import {
  isUserMemoryCategory,
  type MemoryOperation,
  type UserMemoryCategory,
} from './user-memory.types';

export function normalizeFact(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced?.[1]) return fenced[1].trim();
  return trimmed;
}

function parseJsonLoose(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    const arrayStart = raw.indexOf('[');
    const arrayEnd = raw.lastIndexOf(']');
    if (arrayStart >= 0 && arrayEnd > arrayStart) {
      try {
        return JSON.parse(raw.slice(arrayStart, arrayEnd + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function normalizeContent(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const content = value.replace(/\s+/g, ' ').trim();
  if (!content) return null;
  return content.slice(0, USER_MEMORY_LIMITS.maxContentLength);
}

function operationKey(op: MemoryOperation): string {
  if (op.action === 'add') {
    return `add:${normalizeFact(op.content)}`;
  }
  if (op.action === 'update') {
    return `update:${op.targetId}`;
  }
  return `delete:${op.targetId}`;
}

export function parseMemoryOperations(
  raw: string | null,
  knownIds: Set<string>,
): MemoryOperation[] {
  if (!raw || !raw.trim()) return [];

  const parsed = parseJsonLoose(stripMarkdownFences(raw));
  if (parsed === null) return [];

  const items = Array.isArray(parsed)
    ? parsed
    : Array.isArray((parsed as { operations?: unknown }).operations)
      ? (parsed as { operations: unknown[] }).operations
      : null;
  if (!items) return [];

  const operations: MemoryOperation[] = [];
  const seen = new Set<string>();

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const action = record.action;

    if (action === 'add') {
      const content = normalizeContent(record.content);
      if (!content) continue;
      const category: UserMemoryCategory = isUserMemoryCategory(record.category)
        ? record.category
        : 'context';
      const op: MemoryOperation = { action: 'add', content, category };
      const key = operationKey(op);
      if (seen.has(key)) continue;
      seen.add(key);
      operations.push(op);
    } else if (action === 'update') {
      const targetId =
        typeof record.targetId === 'string' ? record.targetId : null;
      if (!targetId || !knownIds.has(targetId)) continue;
      const content = normalizeContent(record.content);
      if (!content) continue;
      const op: MemoryOperation = {
        action: 'update',
        targetId,
        content,
        ...(isUserMemoryCategory(record.category)
          ? { category: record.category }
          : {}),
      };
      const key = operationKey(op);
      if (seen.has(key)) continue;
      seen.add(key);
      operations.push(op);
    } else if (action === 'delete') {
      const targetId =
        typeof record.targetId === 'string' ? record.targetId : null;
      if (!targetId || !knownIds.has(targetId)) continue;
      const op: MemoryOperation = { action: 'delete', targetId };
      const key = operationKey(op);
      if (seen.has(key)) continue;
      seen.add(key);
      operations.push(op);
    }

    if (operations.length >= 3) break;
  }

  return operations;
}
