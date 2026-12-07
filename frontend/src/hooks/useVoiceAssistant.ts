import { useCallback, useEffect, useRef, useState } from 'react';
import { askQuestion } from '../services/api';
import type { OrbState } from '../types/assistant';
import { useMicVolume } from './useMicVolume';
import { useSpeechRecognition, type SpeechLang } from './useSpeechRecognition';
import { useSpeechSynthesis } from './useSpeechSynthesis';

interface UseVoiceAssistantResult {
  orbState: OrbState;
  micVolume: number;
  speechPulse: number;
  statusMessage: string | null;
  needsTap: boolean;
  handleTapToStart: () => void;
  speechLang: SpeechLang;
  setSpeechLang: (lang: SpeechLang) => void;
}

/**
 * Coordinates mic input, speech recognition, backend /ask calls,
 * and speech synthesis output.
 */
export function useVoiceAssistant(): UseVoiceAssistantResult {
  const [speechLang, setSpeechLang] = useState<SpeechLang>('en-IN');
  const [orbState, setOrbState] = useState<OrbState>('IDLE');
  const [speechPulse, setSpeechPulse] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);

  const sessionIdRef = useRef(`session-${Date.now()}`);
  const stateRef = useRef<OrbState>('IDLE');
  const idleTimerRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);
  const speechStartedAtRef = useRef(0);

  const updateState = useCallback((next: OrbState) => {
    stateRef.current = next;
    setOrbState(next);
  }, []);

  const { micVolume, permissionState, error: micError } = useMicVolume(hasInteracted);
  const { isSupported: ttsSupported, speak, cancel: cancelSpeech, unlock: unlockTts } =
    useSpeechSynthesis();

  const handleTapToStart = useCallback(() => {
    if (hasInteracted) return;
    unlockTts();
    setHasInteracted(true);
  }, [hasInteracted, unlockTts]);

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const scheduleIdleReturn = useCallback(() => {
    clearIdleTimer();
    idleTimerRef.current = window.setTimeout(() => {
      if (stateRef.current === 'LISTENING') {
        updateState('IDLE');
      }
    }, 900);
  }, [clearIdleTimer, updateState]);

  // Ref to pause/resume recognition without circular dependency
  const recognitionControlsRef = useRef<{ pause: () => void; resume: () => void }>({
    pause: () => {},
    resume: () => {},
  });

  const speakReply = useCallback(
    (text: string, lang: 'en' | 'hi', tSpeechFinal: number, tBackendDone: number) => {
      if (!ttsSupported) {
        updateState('IDLE');
        setStatusMessage('Text-to-speech is not supported in this browser.');
        recognitionControlsRef.current.resume();
        return;
      }

      // Pause recognition while speaking so the bot does not hear itself
      recognitionControlsRef.current.pause();

      speak(text, lang, {
        onStart: () => {
          const tSpeechStart = performance.now();
          speechStartedAtRef.current = tSpeechStart;
          console.log(`[TTS Start] Speaking (${lang === 'hi' ? 'hi-IN' : 'en-IN'}): "${text}"`);
          console.log(
            `[Latency] speech-final -> backend=${(tBackendDone - tSpeechFinal).toFixed(1)}ms, ` +
              `backend -> speech-start=${(tSpeechStart - tBackendDone).toFixed(1)}ms, ` +
              `total=${(tSpeechStart - tSpeechFinal).toFixed(1)}ms`
          );
          updateState('SPEAKING');
          setSpeechPulse((p) => p + 1);
        },
        onBoundary: () => {
          setSpeechPulse((p) => p + 1);
        },
        onEnd: () => {
          updateState('IDLE');
          setStatusMessage(null);
          recognitionControlsRef.current.resume();
        },
        onError: () => {
          updateState('IDLE');
          setStatusMessage('Could not play voice response.');
          recognitionControlsRef.current.resume();
        },
      });
    },
    [speak, ttsSupported, updateState]
  );

  const handleInterimSpeech = useCallback(() => {
    if (stateRef.current === 'IDLE' || stateRef.current === 'LISTENING') {
      updateState('LISTENING');
      setStatusMessage(null);
      scheduleIdleReturn();
    }
  }, [scheduleIdleReturn, updateState]);

  const handleFinalSpeech = useCallback(
    async (transcript: string, detectedLang: 'en' | 'hi') => {
      const cleaned = transcript.trim();
      if (cleaned.length < 2 || inFlightRef.current) return;

      console.log(`[STT Final] text="${cleaned}" lang=${detectedLang}`);

      // Voice commands to switch recognition language without any UI buttons
      // (Includes Devanagari equivalents because hi-IN SpeechRecognition transcribes English words in Hindi script)
      const lower = cleaned.toLowerCase();
      if (
        lower === 'switch to hindi' ||
        lower === 'hindi mein baat karo' ||
        lower.includes('हिंदी में बात') ||
        lower.includes('स्विच टू हिंदी')
      ) {
        setSpeechLang('hi-IN');
        speakReply('ठीक है, अब आप हिंदी में बात कर सकते हैं।', 'hi', performance.now(), performance.now());
        return;
      }
      if (
        lower === 'switch to english' ||
        lower === 'speak in english' ||
        lower === 'english mein baat karo' ||
        lower.includes('स्विच टू इंग्लिश') ||
        lower.includes('स्पीक इन इंग्लिश') ||
        lower.includes('इंग्लिश में') ||
        lower.includes('अंग्रेजी में')
      ) {
        setSpeechLang('en-IN');
        speakReply('Okay, switched to English.', 'en', performance.now(), performance.now());
        return;
      }

      inFlightRef.current = true;
      clearIdleTimer();

      const tSpeechFinal = performance.now();
      updateState('PROCESSING');
      setStatusMessage(null);
      recognitionControlsRef.current.pause();

      try {
        console.log('[API Request] POST /ask', {
          text: cleaned,
          language: detectedLang,
          session_id: sessionIdRef.current,
        });
        const res = await askQuestion(cleaned, detectedLang, sessionIdRef.current);
        const tBackendDone = performance.now();
        console.log('[API Response]', res);

        if (!res.answer || !res.answer.trim()) {
          const fallback =
            detectedLang === 'hi'
              ? 'माफ़ कीजिए, यह जानकारी मेरे डेटाबेस में उपलब्ध नहीं है।'
              : "Sorry, I don't have this information in my database.";
          speakReply(fallback, detectedLang, tSpeechFinal, tBackendDone);
        } else {
          speakReply(res.answer, res.language, tSpeechFinal, tBackendDone);
        }
      } catch (err) {
        const tBackendDone = performance.now();
        console.error('[API Error]', err);
        setStatusMessage('Backend is unreachable. Please check the server.');
        const errMsg =
          detectedLang === 'hi'
            ? 'माफ़ कीजिए, अभी सर्वर से संपर्क नहीं हो पा रहा है।'
            : 'Sorry, I cannot reach the server right now.';
        speakReply(errMsg, detectedLang, tSpeechFinal, tBackendDone);
      } finally {
        inFlightRef.current = false;
      }
    },
    [clearIdleTimer, speakReply, updateState]
  );

  const handleSpeechError = useCallback((msg: string) => {
    setStatusMessage(msg);
  }, []);

  const { isSupported: sttSupported, pause, resume } = useSpeechRecognition({
    enabled: permissionState === 'granted',
    lang: speechLang,
    onInterimSpeech: handleInterimSpeech,
    onFinalSpeech: handleFinalSpeech,
    onError: handleSpeechError,
  });

  recognitionControlsRef.current = { pause, resume };

  // React to real mic volume when in IDLE/LISTENING
  useEffect(() => {
    if (permissionState !== 'granted') return;
    if (micVolume > 0.06 && (stateRef.current === 'IDLE' || stateRef.current === 'LISTENING')) {
      updateState('LISTENING');
      scheduleIdleReturn();
    }
  }, [micVolume, permissionState, scheduleIdleReturn, updateState]);

  // Barge-in: if user speaks loudly while bot is SPEAKING (after 500ms grace), cancel TTS and resume listening
  useEffect(() => {
    if (permissionState !== 'granted') return;
    const elapsedSinceSpeak = performance.now() - speechStartedAtRef.current;
    if (stateRef.current === 'SPEAKING' && elapsedSinceSpeak > 500 && micVolume > 0.45) {
      console.log('[Barge-in] User spoke over bot, cancelling speechSynthesis');
      cancelSpeech();
      updateState('LISTENING');
      resume();
      scheduleIdleReturn();
    }
  }, [micVolume, permissionState, cancelSpeech, resume, scheduleIdleReturn, updateState]);

  useEffect(() => {
    return () => {
      clearIdleTimer();
      cancelSpeech();
    };
  }, [clearIdleTimer, cancelSpeech]);

  const displayMessage =
    !hasInteracted
      ? 'Tap anywhere to start'
      : (micError ??
        (!sttSupported ? 'Speech recognition works best in Chrome or Edge.' : statusMessage));

  return {
    orbState,
    micVolume: orbState === 'LISTENING' ? micVolume : 0,
    speechPulse,
    statusMessage: displayMessage,
    needsTap: !hasInteracted,
    handleTapToStart,
    speechLang,
    setSpeechLang,
  };
}
