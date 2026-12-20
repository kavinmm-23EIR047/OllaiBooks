'use client';

import * as React from 'react';

/**
 * One small script drives every homepage animation:
 *  - a single IntersectionObserver reveals [data-reveal] blocks, .lp-emblem and .lp-dash as they scroll in
 *  - [data-tilt] blocks follow the mouse in 3D (mouse devices only, never on touch)
 * Nothing here causes React re-renders; it only toggles classes and CSS variables.
 */
export function LandingMotion() {
  React.useEffect(() => {
    const root = document.querySelector<HTMLElement>('.lp');
    if (!root) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal], .lp-emblem, .lp-dash'));
    let observer: IntersectionObserver | null = null;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-in'));
    } else {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            entry.target.classList.add('is-in');
            observer?.unobserve(entry.target);
          }
        },
        { rootMargin: '0px 0px 6% 0px', threshold: 0.01 },
      );
      targets.forEach((el) => observer!.observe(el));
    }
    // Hide-then-reveal only starts once the observer is ready, so the page never sits blank without JS.
    root.classList.add('lp-motion');

    const cleanups: Array<() => void> = [];
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (finePointer && !reduced) {
      root.querySelectorAll<HTMLElement>('[data-tilt]').forEach((zone) => {
        const target = zone.querySelector<HTMLElement>('[data-tilt-target]') || zone;
        const strength = Number(zone.dataset.tilt) || 6;
        let frame = 0;
        let nx = 0;
        let ny = 0;
        const apply = () => {
          frame = 0;
          target.style.setProperty('--ry', `${(nx * strength).toFixed(2)}deg`);
          target.style.setProperty('--rx', `${(-ny * strength).toFixed(2)}deg`);
        };
        const onMove = (event: PointerEvent) => {
          const rect = zone.getBoundingClientRect();
          nx = (event.clientX - rect.left) / rect.width - 0.5;
          ny = (event.clientY - rect.top) / rect.height - 0.5;
          if (!frame) frame = requestAnimationFrame(apply);
        };
        const onLeave = () => {
          nx = 0;
          ny = 0;
          if (!frame) frame = requestAnimationFrame(apply);
        };
        zone.addEventListener('pointermove', onMove, { passive: true });
        zone.addEventListener('pointerleave', onLeave);
        cleanups.push(() => {
          if (frame) cancelAnimationFrame(frame);
          zone.removeEventListener('pointermove', onMove);
          zone.removeEventListener('pointerleave', onLeave);
        });
      });
    }

    return () => {
      observer?.disconnect();
      cleanups.forEach((fn) => fn());
    };
  }, []);

  return null;
}
