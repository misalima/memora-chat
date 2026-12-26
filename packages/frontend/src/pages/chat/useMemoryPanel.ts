import { useCallback, useRef, useState } from 'react';

export function useMemoryPanel() {
  const [open, setOpen] = useState(false);
  const [selectedAssistantId, setSelectedAssistantId] = useState<string | null>(
    null,
  );
  const triggerRef = useRef<HTMLElement | null>(null);

  const openFor = useCallback((assistantId: string, trigger?: HTMLElement) => {
    triggerRef.current = trigger ?? null;
    setSelectedAssistantId(assistantId);
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    const trigger = triggerRef.current;
    triggerRef.current = null;
    trigger?.focus();
  }, []);

  const toggleFor = useCallback(
    (assistantId: string, trigger?: HTMLElement) => {
      if (open && selectedAssistantId === assistantId) {
        close();
        return;
      }
      openFor(assistantId, trigger);
    },
    [close, open, openFor, selectedAssistantId],
  );

  const remapAssistantId = useCallback((from: string, to: string) => {
    if (from === to) return;
    setSelectedAssistantId((current) => (current === from ? to : current));
  }, []);

  return {
    open,
    selectedAssistantId,
    openFor,
    close,
    toggleFor,
    remapAssistantId,
  };
}
