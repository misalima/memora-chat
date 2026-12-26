import { useEffect, useRef, useState } from 'react';
import type { MemoryMeta } from '../../pages/chat/types';
import { ExcerptCard } from './ExcerptCard';
import { UserMemoryCard } from './UserMemoryCard';

const PANEL_MS = 240;
const PANEL_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

interface MemoryPanelProps {
  memory: MemoryMeta | null;
  open: boolean;
  onClose: () => void;
  onManageMemories?: () => void;
}

function PanelBody({
  memory,
  onManageMemories,
}: {
  memory: MemoryMeta;
  onManageMemories?: () => void;
}) {
  const userMemories = memory.userMemories ?? [];

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
      <section>
        <h3 className="font-display text-sm font-semibold text-teal-900 dark:text-teal-100">
          Sobre você
        </h3>
        {userMemories.length > 0 ? (
          <div className="mt-2 flex flex-col gap-2">
            {userMemories.map((fact) => (
              <UserMemoryCard key={fact.id} memory={fact} />
            ))}
          </div>
        ) : (
          <p className="mt-1 text-sm text-teal-800/80 dark:text-teal-300/70">
            Nada do que você contou antes foi usado nesta resposta.
          </p>
        )}
        {onManageMemories && (
          <button
            type="button"
            onClick={onManageMemories}
            className="mt-3 text-sm font-medium text-teal-700 underline-offset-2 hover:underline dark:text-teal-300"
          >
            Gerenciar memórias
          </button>
        )}
      </section>

      <section>
        <h3 className="font-display text-sm font-semibold text-teal-900 dark:text-teal-100">
          Desta conversa
        </h3>
        {memory.summaryUsed && memory.summaryPreview ? (
          <p className="mt-2 rounded-xl border border-teal-100 bg-teal-50/50 p-3 text-sm text-teal-950 dark:border-white/10 dark:bg-white/[0.04] dark:text-teal-50">
            {memory.summaryPreview}
          </p>
        ) : (
          <p className="mt-1 text-sm text-teal-800/80 dark:text-teal-300/70">
            Quando a conversa ficar longa, o Memora guarda aqui um resumo dela.
          </p>
        )}
      </section>

      <section>
        <h3 className="font-display text-sm font-semibold text-teal-900 dark:text-teal-100">
          De conversas anteriores
        </h3>
        {memory.excerpts.length > 0 ? (
          <div className="mt-2 flex flex-col gap-2">
            {memory.excerpts.map((excerpt) => (
              <ExcerptCard key={excerpt.id} excerpt={excerpt} />
            ))}
          </div>
        ) : (
          <p className="mt-1 text-sm text-teal-800/80 dark:text-teal-300/70">
            Nada de conversas anteriores foi necessário para esta resposta.
          </p>
        )}
      </section>
    </div>
  );
}

function PanelHeader({
  onClose,
  closeButtonRef,
}: {
  onClose: () => void;
  closeButtonRef: React.RefObject<HTMLButtonElement | null>;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-teal-100 px-4 py-3 dark:border-white/10">
      <h2 className="font-display text-base font-semibold text-teal-900 dark:text-teal-100">
        O que o Memora lembrou
      </h2>
      <button
        ref={closeButtonRef}
        type="button"
        onClick={onClose}
        aria-label="Fechar o que o Memora lembrou"
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-teal-800 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-white/[0.06]"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="h-4 w-4"
          aria-hidden="true"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  );
}

function useIsLargeScreen() {
  const [isLarge, setIsLarge] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(min-width: 1024px)').matches
      : true,
  );

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsLarge(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return isLarge;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function useExitAnimation(open: boolean, durationMs: number) {
  const [rendered, setRendered] = useState(open);
  const [visible, setVisible] = useState(open);

  useEffect(() => {
    const timers: number[] = [];

    if (open) {
      timers.push(
        window.setTimeout(() => {
          setRendered(true);
          timers.push(window.setTimeout(() => setVisible(true), 16));
        }, 0),
      );
    } else {
      timers.push(window.setTimeout(() => setVisible(false), 0));
      timers.push(
        window.setTimeout(() => setRendered(false), Math.max(durationMs, 1)),
      );
    }

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [open, durationMs]);

  return { rendered, visible };
}

export function MemoryPanel({
  memory,
  open,
  onClose,
  onManageMemories,
}: MemoryPanelProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [cachedMemory, setCachedMemory] = useState<MemoryMeta | null>(memory);
  const isLargeScreen = useIsLargeScreen();
  const reducedMotion = usePrefersReducedMotion();
  const duration = reducedMotion ? 0 : PANEL_MS;
  const { rendered, visible } = useExitAnimation(open, duration || 1);

  if (memory && memory !== cachedMemory) {
    setCachedMemory(memory);
  }

  const activeMemory = memory ?? cachedMemory;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !visible) return;
    const focus = window.setTimeout(() => closeButtonRef.current?.focus(), 0);
    return () => window.clearTimeout(focus);
  }, [open, visible, isLargeScreen]);

  if (!rendered || !activeMemory) return null;

  const transition = `width ${duration}ms ${PANEL_EASE}, opacity ${duration}ms ${PANEL_EASE}, transform ${duration}ms ${PANEL_EASE}`;

  if (isLargeScreen) {
    return (
      <aside
        role="complementary"
        aria-label="O que o Memora lembrou"
        aria-hidden={!visible}
        className="flex h-full shrink-0 flex-col overflow-hidden border-l border-teal-100 bg-white dark:border-white/10 dark:bg-[#020808]"
        style={{
          width: visible ? '20rem' : '0rem',
          opacity: visible ? 1 : 0,
          transition,
        }}
      >
        <div className="flex h-full w-80 shrink-0 flex-col">
          <PanelHeader onClose={onClose} closeButtonRef={closeButtonRef} />
          <PanelBody
            memory={activeMemory}
            onManageMemories={onManageMemories}
          />
        </div>
      </aside>
    );
  }

  return (
    <div>
      <button
        type="button"
        aria-label="Fechar o que o Memora lembrou"
        className="fixed inset-0 z-40 bg-teal-950/40"
        style={{
          opacity: visible ? 1 : 0,
          transition: `opacity ${duration}ms ${PANEL_EASE}`,
          pointerEvents: visible ? 'auto' : 'none',
        }}
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="O que o Memora lembrou"
        aria-hidden={!visible}
        className="fixed inset-y-0 right-0 z-50 flex w-[min(24rem,90vw)] flex-col border-l border-teal-100 bg-white dark:border-white/10 dark:bg-[#020808]"
        style={{
          transform: visible ? 'translateX(0)' : 'translateX(100%)',
          opacity: visible ? 1 : 0.96,
          transition,
        }}
      >
        <PanelHeader onClose={onClose} closeButtonRef={closeButtonRef} />
        <PanelBody memory={activeMemory} onManageMemories={onManageMemories} />
      </aside>
    </div>
  );
}
