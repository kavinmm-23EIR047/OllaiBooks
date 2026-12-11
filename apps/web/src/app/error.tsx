'use client';

import { AppCrashScreen } from '@/components/layout/app-crash-screen';

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <AppCrashScreen error={error} reset={reset} />;
}
