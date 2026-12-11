'use client';

/* eslint-disable @next/next/no-img-element */
import * as React from 'react';

import {
  SPLASH_LAYERS as LAYERS,
  SPLASH_MAX_WAIT_MS,
  SPLASH_PLAY_MS,
  SPLASH_SEEN_KEY,
} from '@/lib/app-splash-boot';

const REDUCED_MOTION_MS = 900;
const LEAVE_MS = 400;

declare global {
  interface Window { __obSplashStart?: number }
}

export function AppSplash() {
  const [leaving, setLeaving] = React.useState(false);

  React.useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains('ob-splash')) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const total = reduced ? REDUCED_MOTION_MS : SPLASH_PLAY_MS;

    let timer = 0;
    let removeTimer = 0;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      try { sessionStorage.setItem(SPLASH_SEEN_KEY, '1'); } catch { /* storage blocked */ }
      setLeaving(true);
      removeTimer = window.setTimeout(() => root.classList.remove('ob-splash', 'ob-splash-play'), LEAVE_MS);
    };
    // Time the ending from when the animation really started playing (the boot
    // script starts it once the images are ready), not from page load.
    const scheduleFromStart = () => {
      const started = window.__obSplashStart ?? performance.now();
      window.clearTimeout(timer);
      timer = window.setTimeout(finish, Math.max(0, total - (performance.now() - started)));
    };
    if (window.__obSplashStart !== undefined) {
      scheduleFromStart();
    } else {
      window.addEventListener('ob-splash-play', scheduleFromStart, { once: true });
      // Safety net if the boot script never started it.
      timer = window.setTimeout(finish, SPLASH_MAX_WAIT_MS + total + 500);
    }

    const el = document.getElementById('ob-splash');
    el?.addEventListener('click', finish, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(removeTimer);
      window.removeEventListener('ob-splash-play', scheduleFromStart);
      el?.removeEventListener('click', finish);
    };
  }, []);

  return (
    <div id="ob-splash" className={`ob-splash-root${leaving ? ' ob-splash-leaving' : ''}`} aria-hidden="true">
      <div className="ob-splash-stage">
        {LAYERS.map((name) => (
          <img key={name} src={`/splash/${name}.png`} alt="" decoding="async" fetchPriority="high" className={`ob-layer ob-${name}`} />
        ))}
        <span className="ob-pen-glow" />
      </div>
    </div>
  );
}
