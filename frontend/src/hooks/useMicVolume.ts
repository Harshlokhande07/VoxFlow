import { useEffect, useRef, useState } from 'react';

export type MicPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported';

interface UseMicVolumeResult {
  micVolume: number;
  permissionState: MicPermissionState;
  error: string | null;
}

/**
 * Requests microphone access on mount and measures real-time audio volume
 * using the Web Audio API AnalyserNode (normalized to [0, 1]).
 */
export function useMicVolume(enabled = true): UseMicVolumeResult {
  const [micVolume, setMicVolume] = useState(0);
  const [permissionState, setPermissionState] = useState<MicPermissionState>('prompt');
  const [error, setError] = useState<string | null>(null);

  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setPermissionState('unsupported');
      setError('Microphone access is not supported in this browser.');
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;

    async function initMic() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        setPermissionState('granted');
        setError(null);

        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const updateVolume = () => {
          if (cancelled) return;
          analyser.getByteTimeDomainData(dataArray);

          let sumSquares = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const normalized = (dataArray[i] - 128) / 128;
            sumSquares += normalized * normalized;
          }
          const rms = Math.sqrt(sumSquares / dataArray.length);
          // Scale RMS so normal speech sits nicely in [0.15, 1.0]
          const scaled = Math.min(1, Math.max(0, (rms - 0.015) * 5));
          setMicVolume(scaled);

          rafRef.current = requestAnimationFrame(updateVolume);
        };

        updateVolume();
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Microphone permission denied.';
        setPermissionState('denied');
        setError(
          msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('denied')
            ? 'Microphone permission was denied. Please allow mic access to talk.'
            : 'Could not access microphone. Please check your audio device.'
        );
      }
    }

    initMic();

    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
    };
  }, [enabled]);

  return { micVolume, permissionState, error };
}
