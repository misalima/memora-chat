import type { MemoryMeta } from '../../pages/chat/types';

export function memoryChipLabel(memory: MemoryMeta): string {
  const excerptCount = memory.excerpts.length;
  const excerptLabel =
    excerptCount === 1 ? '1 trecho' : `${excerptCount} trechos`;

  if (excerptCount > 0 && memory.summaryUsed) {
    return `Memória · ${excerptLabel} · resumo ativo`;
  }
  if (excerptCount > 0) {
    return `Memória · ${excerptLabel}`;
  }
  return 'Memória · resumo ativo';
}

export function shouldShowMemoryChip(memory: MemoryMeta | undefined): boolean {
  return Boolean(memory && (memory.excerpts.length > 0 || memory.summaryUsed));
}
