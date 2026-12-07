import type { OrbState } from '../types/assistant';

interface VoiceStatusProps {
  state: OrbState;
  message?: string | null;
}

const STATE_LABELS: Record<OrbState, string> = {
  IDLE: 'Ready',
  LISTENING: 'Listening',
  PROCESSING: 'Thinking',
  SPEAKING: 'Speaking',
};

export function VoiceStatus({ state, message }: VoiceStatusProps) {
  return (
    <div className="voice-status" aria-live="polite">
      <span className={`status-dot status-dot--${state.toLowerCase()}`} />
      <span className="status-label">{message || STATE_LABELS[state]}</span>
    </div>
  );
}
