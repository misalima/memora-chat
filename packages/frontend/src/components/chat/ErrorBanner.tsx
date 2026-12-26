interface ErrorBannerProps {
  message: string;
  onDismiss: () => void;
}

export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="mx-auto flex w-full max-w-3xl items-start justify-between gap-3 px-4 pt-3 text-sm text-rose-700 dark:text-rose-400"
    >
      <p className="min-w-0 flex-1 leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Fechar aviso"
        className="shrink-0 rounded-lg px-2 py-0.5 text-rose-700 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
      >
        ×
      </button>
    </div>
  );
}
