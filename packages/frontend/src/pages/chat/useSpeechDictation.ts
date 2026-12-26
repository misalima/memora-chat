import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getSpeechRecognitionConstructor,
  type SpeechRecognitionErrorEventLike,
  type SpeechRecognitionEventLike,
  type SpeechRecognitionLike,
} from './speechRecognition';

export interface UseSpeechDictationOptions {
  /** BCP 47 language tag. Defaults to Brazilian Portuguese. */
  lang?: string;
  /** Called with each finalized transcript segment (trimmed). */
  onFinalTranscript?: (transcript: string) => void;
}

export interface UseSpeechDictationResult {
  isSupported: boolean;
  isListening: boolean;
  interimTranscript: string;
  error: string | null;
  start: () => void;
  /** Soft stop: ends listening immediately; finals for the open utterance may still arrive. */
  stop: () => void;
  /** Hard cancel: discards interim text and ignores any late results from this session. */
  abort: () => void;
  toggle: () => void;
  clearError: () => void;
}

function mapRecognitionError(code: string): string | null {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Permissão do microfone negada. Permita o acesso ao microfone para ditado.';
    case 'audio-capture':
      return 'Não foi possível acessar o microfone. Verifique se ele está conectado e disponível.';
    case 'network':
      return 'Falha de rede no reconhecimento de voz. Verifique sua conexão e tente de novo.';
    case 'no-speech':
      // Quiet stop — no banner needed for a brief silence.
      return null;
    case 'aborted':
      return null;
    default:
      return 'Não foi possível continuar o ditado. Tente novamente.';
  }
}

export function useSpeechDictation(
  options: UseSpeechDictationOptions = {},
): UseSpeechDictationResult {
  const { lang = 'pt-BR', onFinalTranscript } = options;
  const [isSupported] = useState(
    () => getSpeechRecognitionConstructor() !== null,
  );
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wantListeningRef = useRef(false);
  const sessionIdRef = useRef(0);
  const lastFinalIndexRef = useRef(-1);
  const onFinalRef = useRef(onFinalTranscript);
  const langRef = useRef(lang);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const clearError = useCallback(() => setError(null), []);

  const detachRecognition = useCallback(
    (recognition: SpeechRecognitionLike) => {
      recognition.onstart = null;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
    },
    [],
  );

  const teardown = useCallback(
    (mode: 'abort' | 'stop' = 'abort') => {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (!recognition) return;
      detachRecognition(recognition);
      try {
        if (mode === 'stop') {
          recognition.stop();
        } else {
          recognition.abort();
        }
      } catch {
        // ignore — already stopped
      }
    },
    [detachRecognition],
  );

  const invalidateSession = useCallback(() => {
    sessionIdRef.current += 1;
    lastFinalIndexRef.current = -1;
  }, []);

  const stop = useCallback(() => {
    wantListeningRef.current = false;
    // Flip listening off immediately so a rapid second click can restart.
    setIsListening(false);
    setInterimTranscript('');
    const recognition = recognitionRef.current;
    if (!recognition) return;
    try {
      recognition.stop();
    } catch {
      recognitionRef.current = null;
    }
  }, []);

  const abort = useCallback(() => {
    wantListeningRef.current = false;
    invalidateSession();
    setIsListening(false);
    setInterimTranscript('');
    teardown('abort');
  }, [invalidateSession, teardown]);

  const start = useCallback(() => {
    const Recognition = getSpeechRecognitionConstructor();
    if (!Recognition) {
      setError('Seu navegador não oferece ditado por voz.');
      return;
    }

    setError(null);
    wantListeningRef.current = true;
    invalidateSession();
    const sessionId = sessionIdRef.current;
    lastFinalIndexRef.current = -1;

    teardown('abort');

    const recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = langRef.current;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      if (sessionIdRef.current !== sessionId) return;
      setIsListening(true);
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      if (sessionIdRef.current !== sessionId) return;

      let interim = '';
      let finalized = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const piece = result[0]?.transcript ?? '';
        if (result.isFinal) {
          // Android Chrome can re-emit the same final index; skip duplicates.
          if (i <= lastFinalIndexRef.current) continue;
          lastFinalIndexRef.current = i;
          finalized += piece;
        } else {
          interim += piece;
        }
      }

      setInterimTranscript(interim);

      const trimmedFinal = finalized.trim();
      if (trimmedFinal) {
        onFinalRef.current?.(trimmedFinal);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (sessionIdRef.current !== sessionId) return;
      const message = mapRecognitionError(event.error);
      if (message) {
        setError(message);
      }
      if (
        event.error === 'not-allowed' ||
        event.error === 'service-not-allowed' ||
        event.error === 'audio-capture' ||
        event.error === 'network'
      ) {
        wantListeningRef.current = false;
      }
    };

    recognition.onend = () => {
      if (sessionIdRef.current !== sessionId) return;

      setInterimTranscript('');
      if (wantListeningRef.current) {
        // Chrome ends continuous sessions periodically; restart while desired.
        try {
          lastFinalIndexRef.current = -1;
          recognition.start();
          return;
        } catch {
          // InvalidStateError or similar — give up this session.
          wantListeningRef.current = false;
        }
      }
      setIsListening(false);
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      setIsListening(true);
    } catch {
      wantListeningRef.current = false;
      setIsListening(false);
      recognitionRef.current = null;
      setError('Não foi possível iniciar o ditado. Tente novamente.');
    }
  }, [invalidateSession, teardown]);

  const toggle = useCallback(() => {
    if (wantListeningRef.current || isListening) {
      stop();
      return;
    }
    // After a soft stop, recognition may still be winding down — start()
    // aborts/replaces it so a rapid second click restarts cleanly.
    start();
  }, [isListening, start, stop]);

  useEffect(() => {
    return () => {
      wantListeningRef.current = false;
      invalidateSession();
      teardown('abort');
    };
  }, [invalidateSession, teardown]);

  return {
    isSupported,
    isListening,
    interimTranscript,
    error,
    start,
    stop,
    abort,
    toggle,
    clearError,
  };
}

/** Append a finalized dictation segment to existing composer text with spacing. */
export function appendDictationSegment(
  existing: string,
  segment: string,
): string {
  const next = segment.trim();
  if (!next) return existing;
  if (!existing) return next;
  if (/\s$/.test(existing)) return `${existing}${next}`;
  if (/^[.,!?;:]/.test(next)) return `${existing}${next}`;
  return `${existing} ${next}`;
}

/** Combine committed composer text with the live interim transcript. */
export function combineComposerDraft(value: string, interim: string): string {
  return appendDictationSegment(value, interim);
}
