interface ConfirmClearMemoriesDialogProps {
  count: number;
  clearing: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmClearMemoriesDialog({
  count,
  clearing,
  onClose,
  onConfirm,
}: ConfirmClearMemoriesDialogProps) {
  return (
    <div className="dialog-backdrop fixed inset-0 z-[70] flex items-end justify-center bg-teal-950/30 p-4 sm:items-center dark:bg-black/70">
      <button
        type="button"
        aria-label="Fechar"
        className="absolute inset-0"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="clear-memories-title"
        aria-describedby="clear-memories-desc"
        className="dialog-panel relative w-full max-w-sm rounded-2xl border border-teal-100 bg-white px-8 py-5 dark:border-white/10 dark:bg-[#020808]"
      >
        <h3
          id="clear-memories-title"
          className="font-display text-lg font-semibold tracking-tight text-teal-950 dark:text-teal-50"
        >
          Limpar todas as memórias?
        </h3>
        <p
          id="clear-memories-desc"
          className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-teal-200/80"
        >
          O Memora vai esquecer os {count} fatos salvos sobre você. Isso não
          pode ser desfeito.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={clearing}
            className="rounded-lg px-3 py-1.5 text-sm text-teal-800 transition hover:bg-teal-50 disabled:opacity-50 dark:text-teal-200 dark:hover:bg-white/[0.06]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={clearing}
            className="rounded-lg px-3 py-1.5 text-sm text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
          >
            {clearing ? 'Limpando...' : 'Limpar tudo'}
          </button>
        </div>
      </div>
    </div>
  );
}
