import { AIOrb } from './components/AIOrb';
import { VoiceStatus } from './components/VoiceStatus';
import { useVoiceAssistant } from './hooks/useVoiceAssistant';

export function App() {
  const { orbState, micVolume, speechPulse, statusMessage, needsTap, handleTapToStart } =
    useVoiceAssistant();

  return (
    <main
      className="app-shell"
      onClick={needsTap ? handleTapToStart : undefined}
      style={needsTap ? { cursor: 'pointer' } : undefined}
    >
      <AIOrb state={orbState} micVolume={micVolume} speechPulse={speechPulse} />
      <VoiceStatus state={orbState} message={statusMessage} />
    </main>
  );
}

export default App;
