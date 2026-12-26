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
  stop: () => void;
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
  const onFinalRef = useRef(onFinalTranscript);
  const langRef = useRef(lang);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const clearError = useCallback(() => setError(null), []);

  const teardown = useCallback(() => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (!recognition) return;
    recognition.onstart = null;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try {
      recognition.abort();
    } catch {
      // ignore — already stopped
    }
  }, []);

  const stop = useCallback(() => {
    wantListeningRef.current = false;
    setInterimTranscript('');
    const recognition = recognitionRef.current;
    if (!recognition) {
      setIsListening(false);
      return;
    }
    try {
      recognition.stop();
    } catch {
      setIsListening(false);
    }
  }, []);

  const start = useCallback(() => {
    const Recognition = getSpeechRecognitionConstructor();
    if (!Recognition) {
      setError('Seu navegador não oferece ditado por voz.');
      return;
    }

    setError(null);
    wantListeningRef.current = true;

    teardown();

    const recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = langRef.current;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = '';
      let finalized = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const piece = result[0]?.transcript ?? '';
        if (result.isFinal) {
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
      setInterimTranscript('');
      if (wantListeningRef.current) {
        // Chrome ends continuous sessions periodically; restart while desired.
        try {
          recognition.start();
          return;
        } catch {
          wantListeningRef.current = false;
        }
      }
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      wantListeningRef.current = false;
      setIsListening(false);
      recognitionRef.current = null;
      setError('Não foi possível iniciar o ditado. Tente novamente.');
    }
  }, [teardown]);

  const toggle = useCallback(() => {
    if (wantListeningRef.current || isListening) {
      stop();
      return;
    }
    start();
  }, [isListening, start, stop]);

  useEffect(() => {
    return () => {
      wantListeningRef.current = false;
      teardown();
    };
  }, [teardown]);

  return {
    isSupported,
    isListening,
    interimTranscript,
    error,
    start,
    stop,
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
