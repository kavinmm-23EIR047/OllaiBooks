import { VoiceAgentPage } from '@/modules/voice-agent';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'AI Voice Calling Agent - OllaiBooks',
};

export default function Page() {
  return <VoiceAgentPage />;
}
