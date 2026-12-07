import { useCallback, useEffect, useRef } from 'react';

interface SpeakOptions {
  onStart?: () => void;
  onBoundary?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

interface UseSpeechSynthesisResult {
  isSupported: boolean;
  speak: (text: string, lang: 'en' | 'hi', options?: SpeakOptions) => void;
  cancel: () => void;
  unlock: () => void;
}

function pickVoice(lang: 'en' | 'hi'): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const preferredPrefix = lang === 'hi' ? 'hi' : 'en-in';
  const fallbackPrefix = lang === 'hi' ? 'hi' : 'en';

  return (
    voices.find((v) => v.lang.toLowerCase().startsWith(preferredPrefix)) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(fallbackPrefix)) ||
    null
  );
}

/**
 * Browser speechSynthesis wrapper for English and Hindi voice output.
 * Isolated in its own hook so TTS can be swapped later without touching UI.
 */
export function useSpeechSynthesis(): UseSpeechSynthesisResult {
  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (!isSupported) return;
    const loadVoices = () => {
      window.speechSynthesis.getVoices();
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      window.speechSynthesis.cancel();
    };
  }, [isSupported]);

  const unlock = useCallback(() => {
    if (!isSupported) return;
    // Prime speechSynthesis on user gesture so later async responses are not blocked
    const silent = new SpeechSynthesisUtterance('');
    silent.volume = 0;
    window.speechSynthesis.speak(silent);
  }, [isSupported]);

  const cancel = useCallback(() => {
    if (!isSupported) return;
    utteranceRef.current = null;
    window.speechSynthesis.cancel();
  }, [isSupported]);

  const speak = useCallback(
    (text: string, lang: 'en' | 'hi', options?: SpeakOptions) => {
      if (!isSupported || !text.trim()) {
        options?.onError?.();
        return;
      }

      // Stop any ongoing utterance before speaking the new answer
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      utterance.rate = 1.0;

      const voice = pickVoice(lang);
      if (voice) {
        utterance.voice = voice;
      }

      utterance.onstart = () => {
        options?.onStart?.();
      };

      utterance.onboundary = () => {
        options?.onBoundary?.();
      };

      utterance.onend = () => {
        utteranceRef.current = null;
        options?.onEnd?.();
      };

      utterance.onerror = (event) => {
        utteranceRef.current = null;
        // 'interrupted' / 'canceled' happens intentionally during barge-in
        if (event.error === 'interrupted' || event.error === 'canceled') {
          return;
        }
        options?.onError?.();
      };

      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    },
    [isSupported]
  );

  return { isSupported, speak, cancel, unlock };
}
