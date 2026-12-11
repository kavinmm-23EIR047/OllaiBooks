import { VoiceAgentPage } from '@/modules/voice-agent';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'AI Voice Calling Agent - OlaiBooks',
};

export default function Page() {
  return <VoiceAgentPage />;
}
