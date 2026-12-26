import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  SpeechRecognitionErrorEventLike,
  SpeechRecognitionEventLike,
  SpeechRecognitionLike,
} from './speechRecognition';
import {
  appendDictationSegment,
  clampComposerText,
  combineComposerDraft,
  MAX_COMPOSER_LENGTH,
  useSpeechDictation,
} from './useSpeechDictation';

class FakeRecognition implements SpeechRecognitionLike {
  continuous = false;
  interimResults = false;
  lang = '';
  maxAlternatives = 1;
  onaudioend = null;
  onaudiostart = null;
  onend: SpeechRecognitionLike['onend'] = null;
  onerror: SpeechRecognitionLike['onerror'] = null;
  onnomatch = null;
  onresult: SpeechRecognitionLike['onresult'] = null;
  onsoundend = null;
  onsoundstart = null;
  onspeechend = null;
  onspeechstart = null;
  onstart: SpeechRecognitionLike['onstart'] = null;

  start() {
    this.onstart?.call(this, new Event('start'));
  }

  stop() {}

  abort() {}

  emitEnd() {
    this.onend?.call(this, new Event('end'));
  }

  emitResult(
    results: Array<{ transcript: string; isFinal: boolean }>,
    resultIndex = 0,
  ) {
    const list = results.map((result) => ({
      isFinal: result.isFinal,
      length: 1,
      item: () => ({ transcript: result.transcript, confidence: 1 }),
      0: { transcript: result.transcript, confidence: 1 },
    }));
    const resultList = {
      length: list.length,
      item: (index: number) => list[index],
    } as SpeechRecognitionEventLike['results'];
    list.forEach((result, index) => {
      Object.defineProperty(resultList, index, { value: result });
    });
    const event = {
      resultIndex,
      results: resultList,
    } as SpeechRecognitionEventLike;
    this.onresult?.call(this, event);
  }

  emitError(error: string) {
    const event = { error, message: error } as SpeechRecognitionErrorEventLike;
    this.onerror?.call(this, event);
  }

  addEventListener() {}
  removeEventListener() {}
  dispatchEvent() {
    return false;
  }
}

const recognitions: FakeRecognition[] = [];

function installSpeechRecognition() {
  recognitions.length = 0;
  class SpeechRecognitionMock extends FakeRecognition {
    constructor() {
      super();
      recognitions.push(this);
    }
  }
  Object.defineProperty(window, 'SpeechRecognition', {
    configurable: true,
    writable: true,
    value: SpeechRecognitionMock,
  });
}

describe('appendDictationSegment', () => {
  it('adds a space between existing text and the next segment', () => {
    expect(appendDictationSegment('olá', 'mundo')).toBe('olá mundo');
  });

  it('does not add a space before punctuation', () => {
    expect(appendDictationSegment('olá', ', mundo')).toBe('olá, mundo');
  });

  it('keeps the composer within the message limit', () => {
    const existing = 'a'.repeat(MAX_COMPOSER_LENGTH - 2);
    expect(appendDictationSegment(existing, 'xyz')).toHaveLength(
      MAX_COMPOSER_LENGTH,
    );
  });
});

describe('combineComposerDraft', () => {
  it('folds interim speech into the current draft', () => {
    expect(combineComposerDraft('nota', 'ditada')).toBe('nota ditada');
  });
});

describe('clampComposerText', () => {
  it('leaves short text unchanged', () => {
    expect(clampComposerText('oi')).toBe('oi');
  });
});

describe('useSpeechDictation', () => {
  beforeEach(() => {
    installSpeechRecognition();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps interim speech after stop until the session ends', () => {
    const onFinalTranscript = vi.fn();
    const { result } = renderHook(() =>
      useSpeechDictation({ onFinalTranscript }),
    );

    act(() => {
      result.current.start();
    });
    act(() => {
      recognitions[0]?.emitResult([{ transcript: 'olá', isFinal: false }]);
    });
    expect(result.current.interimTranscript).toBe('olá');

    act(() => {
      result.current.stop();
    });

    expect(result.current.isListening).toBe(false);
    expect(result.current.interimTranscript).toBe('olá');
    expect(onFinalTranscript).not.toHaveBeenCalled();
  });

  it('commits leftover interim speech when stop ends without a final', () => {
    const onFinalTranscript = vi.fn();
    const { result } = renderHook(() =>
      useSpeechDictation({ onFinalTranscript }),
    );

    act(() => {
      result.current.start();
    });
    act(() => {
      recognitions[0]?.emitResult([{ transcript: 'olá mundo', isFinal: false }]);
    });
    act(() => {
      result.current.stop();
    });
    act(() => {
      recognitions[0]?.emitEnd();
    });

    expect(onFinalTranscript).toHaveBeenCalledWith('olá mundo');
    expect(result.current.interimTranscript).toBe('');
  });

  it('keeps the last utterance when the mic is restarted quickly', () => {
    const onFinalTranscript = vi.fn();
    const { result } = renderHook(() =>
      useSpeechDictation({ onFinalTranscript }),
    );

    act(() => {
      result.current.start();
    });
    const first = recognitions[0];
    act(() => {
      first?.emitResult([{ transcript: 'primeira frase', isFinal: false }]);
    });
    act(() => {
      result.current.stop();
    });
    onFinalTranscript.mockClear();

    act(() => {
      result.current.start();
    });

    expect(onFinalTranscript).toHaveBeenCalledWith('primeira frase');

    act(() => {
      first?.emitResult([{ transcript: 'primeira frase', isFinal: true }]);
    });
    expect(onFinalTranscript).toHaveBeenCalledTimes(1);
  });

  it('discards interim speech on abort', () => {
    const onFinalTranscript = vi.fn();
    const { result } = renderHook(() =>
      useSpeechDictation({ onFinalTranscript }),
    );

    act(() => {
      result.current.start();
    });
    act(() => {
      recognitions[0]?.emitResult([{ transcript: 'rascunho', isFinal: false }]);
    });
    act(() => {
      result.current.abort();
    });

    expect(result.current.interimTranscript).toBe('');
    expect(onFinalTranscript).not.toHaveBeenCalled();
  });

  it('ignores a repeated final result index', () => {
    const onFinalTranscript = vi.fn();
    const { result } = renderHook(() =>
      useSpeechDictation({ onFinalTranscript }),
    );

    act(() => {
      result.current.start();
    });
    act(() => {
      recognitions[0]?.emitResult([{ transcript: 'único', isFinal: true }]);
    });
    act(() => {
      recognitions[0]?.emitResult([{ transcript: 'único', isFinal: true }]);
    });

    expect(onFinalTranscript).toHaveBeenCalledTimes(1);
    expect(onFinalTranscript).toHaveBeenCalledWith('único');
  });
});
