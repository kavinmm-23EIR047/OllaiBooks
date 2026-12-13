'use client';

import * as React from 'react';

/**
 * Shown instead of Next.js's blank "a client-side exception has occurred" page.
 * It shows the real error (so it can be reported) and offers two ways back:
 * a plain reload, and a reload after clearing the app's cached website files.
 * Saved business data (products, bills, local vault) is never touched.
 */
export function AppCrashScreen({ error, reset }: { error: Error & { digest?: string }; reset?: () => void }) {
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    console.error('OolaiBooks crashed:', error);
  }, [error]);

  const details = [
    error?.name && error?.message ? `${error.name}: ${error.message}` : String(error),
    error?.digest ? `Digest: ${error.digest}` : '',
    typeof window !== 'undefined' ? `Page: ${window.location.pathname}` : '',
    typeof navigator !== 'undefined' ? `Device: ${navigator.userAgent}` : '',
    (error?.stack || '').split('\n').slice(1, 6).join('\n'),
  ].filter(Boolean).join('\n');

  async function clearCacheAndReload() {
    setBusy(true);
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      /* Reload anyway. */
    }
    window.location.reload();
  }

  const button: React.CSSProperties = {
    border: 0, borderRadius: 10, padding: '10px 16px', fontWeight: 700, fontSize: 14, cursor: 'pointer',
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#F1F5F9', fontFamily: 'system-ui, sans-serif', color: '#0F172A' }}>
      <div style={{ width: '100%', maxWidth: 520, background: '#fff', borderRadius: 16, padding: 24, boxShadow: '0 10px 30px rgba(15,23,42,.12)' }}>
        <h1 style={{ margin: '0 0 6px', fontSize: 20 }}>Something went wrong</h1>
        <p style={{ margin: '0 0 16px', fontSize: 14, color: '#475569' }}>
          OolaiBooks hit an error. Your saved bills and products are safe. Try reloading; if it happens again,
          use &ldquo;Clear cache &amp; reload&rdquo; and send the details below to support.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          <button type="button" style={{ ...button, background: '#0066FF', color: '#fff' }} onClick={() => (reset ? reset() : window.location.reload())}>
            Reload
          </button>
          <button type="button" disabled={busy} style={{ ...button, background: '#E2E8F0', color: '#0F172A' }} onClick={clearCacheAndReload}>
            {busy ? 'Clearing…' : 'Clear cache & reload'}
          </button>
          <button type="button" style={{ ...button, background: '#E2E8F0', color: '#0F172A' }} onClick={() => navigator.clipboard?.writeText(details).catch(() => undefined)}>
            Copy details
          </button>
        </div>
        <pre style={{ margin: 0, maxHeight: 220, overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 11, background: '#0F172A', color: '#E2E8F0', borderRadius: 10, padding: 12 }}>
          {details}
        </pre>
      </div>
    </div>
  );
}
