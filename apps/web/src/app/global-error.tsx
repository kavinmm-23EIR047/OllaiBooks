'use client';

import { AppCrashScreen } from '@/components/layout/app-crash-screen';

/** Catches errors in the root layout itself, so it must render its own <html>. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>
        <AppCrashScreen error={error} />
      </body>
    </html>
  );
}
