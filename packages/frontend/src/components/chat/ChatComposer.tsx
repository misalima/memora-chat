interface ChatComposerProps {
  value: string;
  sending: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onChange: (value: string) => void;
  onResize: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onStop: () => void;
}

export function ChatComposer({
  value,
  sending,
  inputRef,
  onChange,
  onResize,
  onSubmit,
  onStop,
}: ChatComposerProps) {
  return (
    <form
      onSubmit={(event) => {
        if (sending) {
          event.preventDefault();
          return;
        }
        onSubmit(event);
      }}
      className="border-t border-teal-100 bg-white dark:border-white/10 dark:bg-[#020808]"
    >
      <div className="mx-auto w-full max-w-3xl px-4 py-3">
        <div className="flex items-end gap-2 rounded-2xl border border-teal-100 bg-teal-50/40 px-3 py-2 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/30 dark:border-white/10 dark:bg-[#0a1414] dark:focus-within:border-teal-500 dark:focus-within:ring-teal-500/30">
          <textarea
            ref={inputRef}
            rows={1}
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              onResize();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (!sending) {
                  e.currentTarget.form?.requestSubmit();
                }
              }
            }}
            placeholder="Digite sua mensagem..."
            className="max-h-40 min-h-[44px] flex-1 resize-none bg-transparent px-1 py-2.5 text-base leading-6 text-teal-950 placeholder:text-teal-800/50 focus:outline-none dark:text-teal-50 dark:placeholder:text-teal-400/60"
          />
          {sending ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Parar resposta"
              title="Parar resposta"
              className="mb-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <rect x="6" y="6" width="12" height="12" rx="1.5" />
              </svg>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!value.trim()}
              aria-label="Enviar"
              title="Enviar"
              className="mb-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path d="M22 2L11 13" />
                <path d="M22 2L15 22l-4-9-9-4 20-7z" />
              </svg>
            </button>
          )}
        </div>
        <p className="mt-2 text-center text-xs text-teal-800/60 dark:text-teal-400/60">
          Enter envia · Shift+Enter quebra linha
        </p>
      </div>
    </form>
  );
}
