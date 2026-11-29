interface DeleteConversationDialogProps {
    title: string;
    deleting: boolean;
    error: string;
    onClose: () => void;
    onConfirm: () => void;
}

export function DeleteConversationDialog({
    title,
    deleting,
    error,
    onClose,
    onConfirm,
}: DeleteConversationDialogProps) {
    return (
        <div className="dialog-backdrop fixed inset-0 z-[60] flex items-end justify-center bg-teal-950/30 p-4 sm:items-center dark:bg-black/70">
            <button
                type="button"
                aria-label="Fechar"
                className="absolute inset-0"
                onClick={onClose}
            />
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="delete-dialog-title"
                aria-describedby="delete-dialog-desc"
                className="dialog-panel relative w-full max-w-sm rounded-2xl border border-teal-100 bg-white px-8 py-5 dark:border-white/10 dark:bg-[#020808]"
            >
                <h3
                    id="delete-dialog-title"
                    className="font-display text-lg font-semibold tracking-tight text-teal-950 dark:text-teal-50"
                >
                    Excluir conversa?
                </h3>
                <p
                    id="delete-dialog-desc"
                    className="mt-2 text-sm leading-relaxed text-gray-600 dark:text-teal-200/80"
                >
                    “{title}” será removida com todo o histórico. Isso não pode ser desfeito.
                </p>
                {error && (
                    <p className="mt-3 text-sm text-rose-700 dark:text-rose-400">{error}</p>
                )}
                <div className="mt-5 flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={deleting}
                        className="rounded-lg px-3 py-1.5 text-sm text-teal-800 transition hover:bg-teal-50 disabled:opacity-50 dark:text-teal-200 dark:hover:bg-white/[0.06]"
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={deleting}
                        className="rounded-lg px-3 py-1.5 text-sm text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                    >
                        {deleting ? 'Excluindo...' : 'Excluir'}
                    </button>
                </div>
            </div>
        </div>
    );
}
