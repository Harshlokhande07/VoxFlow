import { useCallback, useEffect, useRef, useState } from 'react';

export type SpeechLang = 'en-IN' | 'hi-IN';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface UseSpeechRecognitionOptions {
  enabled: boolean;
  lang?: SpeechLang;
  onInterimSpeech?: (transcript: string) => void;
  onFinalSpeech: (transcript: string, lang: 'en' | 'hi') => void;
  onError?: (message: string) => void;
}

interface UseSpeechRecognitionResult {
  isSupported: boolean;
  isListening: boolean;
  pause: () => void;
  resume: () => void;
}

const DEVANAGARI_RE = /[\u0900-\u097F]/;

/**
 * Continuous browser Web Speech API wrapper (en-IN / hi-IN) with auto-restart.
 * Isolated in its own hook so STT can be swapped later without touching UI.
 */
export function useSpeechRecognition({
  enabled,
  lang = 'en-IN',
  onInterimSpeech,
  onFinalSpeech,
  onError,
}: UseSpeechRecognitionOptions): UseSpeechRecognitionResult {
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const pausedRef = useRef(false);
  const lastInterimRef = useRef('');
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const onInterimRef = useRef(onInterimSpeech);
  onInterimRef.current = onInterimSpeech;
  const onFinalRef = useRef(onFinalSpeech);
  onFinalRef.current = onFinalSpeech;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const isSupported = getSpeechRecognitionConstructor() !== null;

  const startRecognition = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec || pausedRef.current || !enabledRef.current) return;
    try {
      rec.start();
    } catch {
      // Ignore "already started" errors from rapid restarts
    }
  }, []);

  const pause = useCallback(() => {
    pausedRef.current = true;
    setIsListening(false);
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if not active
    }
  }, []);

  const resume = useCallback(() => {
    pausedRef.current = false;
    startRecognition();
  }, [startRecognition]);

  useEffect(() => {
    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      onErrorRef.current?.('Speech recognition works best in Chrome or Edge.');
      return;
    }

    const recognition = new RecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = lang;

    // Reset pause state whenever a fresh recognition instance is initialized
    pausedRef.current = false;
    lastInterimRef.current = '';

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onspeechstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript?.trim() ?? '';
        if (!transcript) continue;

        if (result.isFinal) {
          lastInterimRef.current = '';
          const detectedLang: 'en' | 'hi' =
            DEVANAGARI_RE.test(transcript) || lang === 'hi-IN' ? 'hi' : 'en';
          onFinalRef.current(transcript, detectedLang);
        } else {
          interim += (interim ? ' ' : '') + transcript;
        }
      }

      if (interim) {
        lastInterimRef.current = interim;
        onInterimRef.current?.(interim);
      }
    };

    recognition.onerror = (event) => {
      // 'no-speech' and 'aborted' are normal in continuous listening; auto-restart handles them
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        pausedRef.current = true;
        onErrorRef.current?.('Speech recognition permission was blocked.');
        return;
      }
      onErrorRef.current?.(`Speech recognition error: ${event.error}`);
    };

    recognition.onend = () => {
      setIsListening(false);
      // Flush unfinalized interim transcript if recognition ended mid-sentence
      const leftover = lastInterimRef.current.trim();
      if (leftover.length >= 2 && !pausedRef.current) {
        lastInterimRef.current = '';
        const detectedLang: 'en' | 'hi' =
          DEVANAGARI_RE.test(leftover) || lang === 'hi-IN' ? 'hi' : 'en';
        onFinalRef.current(leftover, detectedLang);
      }
      // Auto-restart continuous listening unless paused or disabled
      if (!pausedRef.current && enabledRef.current) {
        window.setTimeout(() => {
          startRecognition();
        }, 250);
      }
    };

    recognitionRef.current = recognition;

    if (enabled && !pausedRef.current) {
      startRecognition();
    }

    return () => {
      pausedRef.current = true;
      try {
        recognition.abort();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, [lang, enabled, startRecognition]);

  return { isSupported, isListening, pause, resume };
}
