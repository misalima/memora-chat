import { useCallback, useEffect, useRef } from 'react';
import { useDictationLang } from '../../hooks/useDictationLang';
import {
  appendDictationSegment,
  clampComposerText,
  combineComposerDraft,
  MAX_COMPOSER_LENGTH,
  useSpeechDictation,
} from '../../pages/chat/useSpeechDictation';

interface ChatComposerProps {
  value: string;
  sending: boolean;
  /** Stops dictation when the active conversation changes. */
  conversationId: string | null;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onChange: (value: string) => void;
  onResize: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>, content?: string) => void;
  onStop: () => void;
}

export function ChatComposer({
  value,
  sending,
  conversationId,
  inputRef,
  onChange,
  onResize,
  onSubmit,
  onStop,
}: ChatComposerProps) {
  // Keep the latest composer text available to final-result callbacks without
  // waiting for a passive effect (avoids resurrecting already-sent text).
  const valueRef = useRef(value);
  // eslint-disable-next-line react-hooks/refs -- intentional sync for speech finals
  valueRef.current = value;

  const handleFinalTranscript = useCallback(
    (segment: string) => {
      const next = appendDictationSegment(valueRef.current, segment);
      valueRef.current = next;
      onChange(next);
      requestAnimationFrame(() => onResize());
    },
    [onChange, onResize],
  );

  const updateComposerValue = useCallback(
    (next: string) => {
      const clamped = clampComposerText(next);
      valueRef.current = clamped;
      onChange(clamped);
    },
    [onChange],
  );

  const { lang: dictationLang } = useDictationLang();
  const dictation = useSpeechDictation({
    lang: dictationLang,
    onFinalTranscript: handleFinalTranscript,
  });

  const { isListening, interimTranscript, abort: abortDictation } = dictation;

  const draft = combineComposerDraft(value, interimTranscript);
  const canSend = Boolean(draft.trim());

  // Abort when streaming disables the composer (ignore late finals).
  useEffect(() => {
    if (sending) {
      abortDictation();
    }
  }, [sending, abortDictation]);

  // Abort when switching conversations so late finals never cross threads.
  useEffect(() => {
    abortDictation();
  }, [conversationId, abortDictation]);

  // Escape cancels dictation and discards interim text, including after a soft stop.
  const hasPendingDictation = isListening || Boolean(interimTranscript.trim());
  useEffect(() => {
    if (!hasPendingDictation) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        abortDictation();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasPendingDictation, abortDictation]);

  const submitWithDictationStop = (event: React.FormEvent<HTMLFormElement>) => {
    const content = clampComposerText(
      combineComposerDraft(valueRef.current, interimTranscript),
    ).trim();
    if (!content) {
      event.preventDefault();
      return;
    }

    // Fold interim into the committed draft, then abort so a late onresult
    // cannot re-insert already-sent speech after the composer is cleared.
    valueRef.current = content;
    onChange(content);
    abortDictation();
    onSubmit(event, content);
  };

  const showMic = dictation.isSupported;
  const interim = interimTranscript.trim();

  return (
    <form
      onSubmit={(event) => {
        if (sending) {
          event.preventDefault();
          return;
        }
        submitWithDictationStop(event);
      }}
      className="border-t border-teal-100 bg-white dark:border-white/10 dark:bg-[#020808]"
    >
      <div className="mx-auto w-full max-w-3xl px-4 py-3">
        {dictation.error && (
          <div
            role="alert"
            className="mb-2 flex items-start justify-between gap-3 rounded-xl border border-rose-200/80 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <p className="min-w-0 flex-1 leading-relaxed">{dictation.error}</p>
            <button
              type="button"
              onClick={dictation.clearError}
              aria-label="Fechar aviso de ditado"
              className="shrink-0 rounded-lg px-2 py-0.5 transition hover:bg-rose-100 dark:hover:bg-rose-950/80"
            >
              ×
            </button>
          </div>
        )}

        <p
          aria-live="polite"
          className={
            interim
              ? 'mb-2 max-h-24 overflow-y-auto rounded-xl border border-teal-100 bg-teal-50/60 px-3 py-1.5 text-sm whitespace-pre-wrap text-teal-800/80 dark:border-white/10 dark:bg-white/[0.04] dark:text-teal-300/80'
              : 'sr-only'
          }
        >
          {interim ? (
            <>
              <span
                className="mr-2 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500 align-middle motion-reduce:animate-none"
                aria-hidden="true"
              />
              {interim}
            </>
          ) : (
            ''
          )}
        </p>

        <div className="flex items-end gap-2 rounded-2xl border border-teal-100 bg-teal-50/40 px-3 py-2 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/30 dark:border-white/10 dark:bg-[#0a1414] dark:focus-within:border-teal-500 dark:focus-within:ring-teal-500/30">
          <textarea
            ref={inputRef}
            rows={1}
            value={value}
            maxLength={MAX_COMPOSER_LENGTH}
            onChange={(e) => {
              updateComposerValue(e.target.value);
              onResize();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (!sending && canSend) {
                  e.currentTarget.form?.requestSubmit();
                }
              }
            }}
            placeholder={
              isListening
                ? 'Ouvindo… continue falando'
                : 'Digite sua mensagem...'
            }
            className="max-h-40 min-h-[44px] flex-1 resize-none bg-transparent px-1 py-2.5 text-base leading-6 text-teal-950 placeholder:text-teal-800/50 focus:outline-none dark:text-teal-50 dark:placeholder:text-teal-400/60"
          />

          {showMic ? (
            <button
              type="button"
              onClick={dictation.toggle}
              disabled={sending}
              aria-pressed={isListening}
              aria-label={isListening ? 'Parar ditado' : 'Iniciar ditado'}
              title={isListening ? 'Parar ditado' : 'Ditado por voz'}
              className={`relative mb-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition disabled:cursor-not-allowed disabled:opacity-40 ${
                isListening
                  ? 'bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500'
                  : 'bg-teal-100 text-teal-800 hover:bg-teal-200 dark:bg-white/[0.08] dark:text-teal-100 dark:hover:bg-white/[0.12]'
              }`}
            >
              {isListening ? (
                <span
                  className="pointer-events-none absolute inset-0 animate-ping rounded-xl bg-rose-500/35 motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : null}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="relative h-5 w-5"
                aria-hidden="true"
              >
                <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z" />
                <path d="M19 10v1a7 7 0 0 1-14 0v-1" />
                <line x1="12" y1="18" x2="12" y2="21" />
                <line x1="8" y1="21" x2="16" y2="21" />
              </svg>
            </button>
          ) : null}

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
              disabled={!canSend}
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
          {showMic ? ' · Esc cancela o ditado' : ''}
        </p>
      </div>
    </form>
  );
}
