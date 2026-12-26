import type { MemoryMeta } from '../../pages/chat/types';

export function memoryChipLabel(memory: MemoryMeta): string {
  void memory;
  return 'Memória usada';
}

export function shouldShowMemoryChip(memory: MemoryMeta | undefined): boolean {
  return Boolean(
    memory &&
      ((memory.userMemories?.length ?? 0) > 0 ||
        memory.excerpts.length > 0 ||
        memory.summaryUsed),
  );
}
