import { useCallback, useEffect, useRef, useState } from 'react';
import type { UserMemoryCategory } from './types';
import {
  clearMemories,
  deleteMemory,
  listMemories,
  updateMemory,
  type SavedMemory,
} from '../../services/memory/userMemoryService';

export function useUserMemories() {
  const [memories, setMemories] = useState<SavedMemory[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [actionError, setActionError] = useState('');
  const [liveMessage, setLiveMessage] = useState('');
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await listMemories();
      setMemories(result.memories);
      setTotal(result.total);
    } catch {
      setError('Não foi possível carregar suas memórias.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const result = await listMemories();
        if (cancelled) return;
        setMemories(result.memories);
        setTotal(result.total);
      } catch {
        if (cancelled) return;
        setError('Não foi possível carregar suas memórias.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const openDialog = useCallback(
    (trigger?: HTMLButtonElement | null) => {
      if (trigger) triggerRef.current = trigger;
      setOpen(true);
      setActionError('');
      void refresh();
    },
    [refresh],
  );

  const closeDialog = useCallback(() => {
    setOpen(false);
    setActionError('');
    requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  }, []);

  const remove = useCallback(
    async (id: string) => {
      const previous = memories;
      const next = previous.filter((memory) => memory.id !== id);
      setMemories(next);
      setTotal(next.length);
      setLiveMessage('Memória apagada');
      setActionError('');
      try {
        await deleteMemory(id);
      } catch {
        setMemories(previous);
        setTotal(previous.length);
        setActionError('Não foi possível apagar a memória.');
        setLiveMessage('');
      }
    },
    [memories],
  );

  const edit = useCallback(
    async (
      id: string,
      data: { content?: string; category?: UserMemoryCategory },
    ) => {
      setActionError('');
      try {
        const updated = await updateMemory(id, data);
        setMemories((current) =>
          current.map((memory) => (memory.id === id ? updated : memory)),
        );
        setLiveMessage('Memória salva');
        return updated;
      } catch {
        setActionError('Não foi possível salvar a memória.');
        throw new Error('update failed');
      }
    },
    [],
  );

  const clearAll = useCallback(async () => {
    const previous = memories;
    setMemories([]);
    setTotal(0);
    setActionError('');
    try {
      await clearMemories();
      setLiveMessage('Memórias limpas');
    } catch {
      setMemories(previous);
      setTotal(previous.length);
      setActionError('Não foi possível limpar as memórias.');
      throw new Error('clear failed');
    }
  }, [memories]);

  return {
    memories,
    total,
    loading,
    error,
    actionError,
    liveMessage,
    clearLiveMessage: () => setLiveMessage(''),
    open,
    openDialog,
    closeDialog,
    refresh,
    remove,
    edit,
    clearAll,
    triggerRef,
  };
}
