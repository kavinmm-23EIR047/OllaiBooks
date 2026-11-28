'use client';

/* eslint-disable @next/next/no-img-element */
import * as React from 'react';

import { SPLASH_LAYERS as LAYERS, SPLASH_SEEN_KEY } from '@/lib/app-splash-boot';

const SPLASH_MS = 3900;
const REDUCED_MOTION_MS = 1200;

export function AppSplash() {
  const [leaving, setLeaving] = React.useState(false);

  React.useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains('ob-splash')) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const total = reduced ? REDUCED_MOTION_MS : SPLASH_MS;
    // The animation started at first paint, so only wait for the time left.
    const remaining = Math.max(0, total - performance.now());
    let removeTimer = 0;
    const finish = () => {
      try { sessionStorage.setItem(SPLASH_SEEN_KEY, '1'); } catch { /* storage blocked */ }
      setLeaving(true);
      removeTimer = window.setTimeout(() => root.classList.remove('ob-splash'), 450);
    };
    const timer = window.setTimeout(finish, remaining);
    const skip = () => { window.clearTimeout(timer); finish(); };
    const el = document.getElementById('ob-splash');
    el?.addEventListener('click', skip, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(removeTimer);
      el?.removeEventListener('click', skip);
    };
  }, []);

  return (
    <div id="ob-splash" className={`ob-splash-root${leaving ? ' ob-splash-leaving' : ''}`} aria-hidden="true">
      <div className="ob-splash-stage">
        {LAYERS.map((name) => (
          <img key={name} src={`/splash/${name}.png`} alt="" loading="lazy" decoding="async" className={`ob-layer ob-${name}`} />
        ))}
        <span className="ob-pen-glow" />
      </div>
    </div>
  );
}
