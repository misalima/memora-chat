import type { MemoryMeta } from '../../pages/chat/types';

function userMemoryCount(memory: MemoryMeta): number {
  return memory.userMemories?.length ?? 0;
}

export function memoryChipLabel(memory: MemoryMeta): string {
  const parts = ['Memória'];
  const factCount = userMemoryCount(memory);
  const excerptCount = memory.excerpts.length;

  if (factCount > 0) {
    parts.push(
      factCount === 1 ? '1 fato do perfil' : `${factCount} fatos do perfil`,
    );
  }
  if (excerptCount > 0) {
    parts.push(excerptCount === 1 ? '1 trecho' : `${excerptCount} trechos`);
  }
  if (memory.summaryUsed) {
    parts.push('resumo ativo');
  }

  return parts.join(' · ');
}

export function memoryChipDetails(memory: MemoryMeta): string {
  const parts: string[] = [];
  const factCount = userMemoryCount(memory);
  const excerptCount = memory.excerpts.length;

  if (factCount > 0) {
    parts.push(
      factCount === 1 ? '1 fato do perfil' : `${factCount} fatos do perfil`,
    );
  }
  if (excerptCount > 0) {
    parts.push(excerptCount === 1 ? '1 trecho' : `${excerptCount} trechos`);
  }
  if (memory.summaryUsed) {
    parts.push('resumo ativo');
  }

  return parts.join(', ');
}

export function shouldShowMemoryChip(memory: MemoryMeta | undefined): boolean {
  return Boolean(
    memory &&
      ((memory.userMemories?.length ?? 0) > 0 ||
        memory.excerpts.length > 0 ||
        memory.summaryUsed),
  );
}
