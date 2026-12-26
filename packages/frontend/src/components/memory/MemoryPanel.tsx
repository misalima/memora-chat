import { useEffect, useRef, useState } from 'react';
import type { MemoryMeta } from '../../pages/chat/types';
import { ExcerptCard } from './ExcerptCard';
import { UserMemoryCard } from './UserMemoryCard';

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
          Memória do usuário
        </h3>
        {userMemories.length > 0 ? (
          <div className="mt-2 flex flex-col gap-2">
            {userMemories.map((fact) => (
              <UserMemoryCard key={fact.id} memory={fact} />
            ))}
          </div>
        ) : (
          <p className="mt-1 text-sm text-teal-800/80 dark:text-teal-300/70">
            Nenhum fato salvo sobre você foi usado nesta resposta.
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
          Janela recente
        </h3>
        <p className="mt-1 text-sm text-teal-800/80 dark:text-teal-300/70">
          Últimas {memory.shortTermCount} mensagens enviadas ao modelo
        </p>
      </section>

      <section>
        <h3 className="font-display text-sm font-semibold text-teal-900 dark:text-teal-100">
          Resumo da conversa
        </h3>
        {memory.summaryUsed && memory.summaryPreview ? (
          <p className="mt-2 rounded-xl border border-teal-100 bg-teal-50/50 p-3 text-sm text-teal-950 dark:border-white/10 dark:bg-white/[0.04] dark:text-teal-50">
            {memory.summaryPreview}
          </p>
        ) : (
          <p className="mt-1 text-sm text-teal-800/80 dark:text-teal-300/70">
            Nenhum resumo ainda. O resumo é criado quando a conversa fica longa.
          </p>
        )}
      </section>

      <section>
        <h3 className="font-display text-sm font-semibold text-teal-900 dark:text-teal-100">
          Trechos recuperados (RAG)
        </h3>
        {memory.excerpts.length > 0 ? (
          <div className="mt-2 flex flex-col gap-2">
            {memory.excerpts.map((excerpt) => (
              <ExcerptCard key={excerpt.id} excerpt={excerpt} />
            ))}
          </div>
        ) : (
          <p className="mt-1 text-sm text-teal-800/80 dark:text-teal-300/70">
            Nenhum trecho antigo relevante para esta pergunta.
          </p>
        )}
      </section>

      <p className="text-xs text-teal-800/70 dark:text-teal-400/70">
        Trechos com similaridade abaixo de 0,5 são descartados. Fatos do perfil
        vêm de conversas anteriores.
      </p>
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
        Contexto usado
      </h2>
      <button
        ref={closeButtonRef}
        type="button"
        onClick={onClose}
        aria-label="Fechar painel de contexto"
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

export function MemoryPanel({
  memory,
  open,
  onClose,
  onManageMemories,
}: MemoryPanelProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const isLargeScreen = useIsLargeScreen();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open) closeButtonRef.current?.focus();
  }, [open, isLargeScreen]);

  if (!open || !memory) return null;

  if (isLargeScreen) {
    return (
      <aside
        role="complementary"
        aria-label="Contexto usado"
        className="flex h-full w-80 shrink-0 flex-col border-l border-teal-100 bg-white dark:border-white/10 dark:bg-[#020808]"
      >
        <PanelHeader onClose={onClose} closeButtonRef={closeButtonRef} />
        <PanelBody memory={memory} onManageMemories={onManageMemories} />
      </aside>
    );
  }

  return (
    <div>
      <button
        type="button"
        aria-label="Fechar painel de contexto"
        className="fixed inset-0 z-40 bg-teal-950/40"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Contexto usado"
        className="fixed inset-y-0 right-0 z-50 flex w-[min(24rem,90vw)] flex-col border-l border-teal-100 bg-white dark:border-white/10 dark:bg-[#020808]"
      >
        <PanelHeader onClose={onClose} closeButtonRef={closeButtonRef} />
        <PanelBody memory={memory} onManageMemories={onManageMemories} />
      </aside>
    </div>
  );
}
