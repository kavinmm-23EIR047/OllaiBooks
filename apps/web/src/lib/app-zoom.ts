import * as React from 'react';
import { getDesktopBridge } from './native-app';

export const ZOOM_STORAGE_KEY = 'olaibooks:zoom-percent:v1';
export const MIN_ZOOM_PERCENT = 70;
export const MAX_ZOOM_PERCENT = 150;
export const ZOOM_STEP_PERCENT = 10;

export function clampZoomPercent(value: number): number {
  if (!Number.isFinite(value)) return 100;
  return Math.min(MAX_ZOOM_PERCENT, Math.max(MIN_ZOOM_PERCENT, Math.round(value / ZOOM_STEP_PERCENT) * ZOOM_STEP_PERCENT));
}

/**
 * Persists and applies app-wide zoom (native Electron Chromium zoom in desktop
 * builds, CSS root zoom + Ctrl/Cmd shortcuts in web/mobile builds).
 */
export function useAppZoom() {
  const [zoomPercent, setZoomPercent] = React.useState<number>(() => {
    if (typeof window === 'undefined') return 100;
    try {
      const saved = Number.parseInt(window.localStorage.getItem(ZOOM_STORAGE_KEY) || '100', 10);
      return clampZoomPercent(saved);
    } catch {
      return 100;
    }
  });

  const changeZoom = React.useCallback((next: number) => {
    setZoomPercent(clampZoomPercent(next));
  }, []);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(ZOOM_STORAGE_KEY, String(zoomPercent));
    } catch {
      /* ignore storage failure */
    }
    const bridge = getDesktopBridge();
    const docStyle = document.documentElement.style as CSSStyleDeclaration & { zoom?: string };
    if (bridge?.setZoom) {
      void bridge.setZoom(zoomPercent / 100);
      docStyle.zoom = '';
    } else {
      docStyle.zoom = zoomPercent === 100 ? '' : `${zoomPercent}%`;
    }
  }, [zoomPercent]);

  React.useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge?.onZoomChanged) return;
    return bridge.onZoomChanged((factor) => {
      const pct = clampZoomPercent(Number(factor || 1) * 100);
      setZoomPercent(pct);
      try {
        window.localStorage.setItem(ZOOM_STORAGE_KEY, String(pct));
      } catch {
        /* ignore */
      }
    });
  }, []);

  React.useEffect(() => {
    if (typeof window === 'undefined' || getDesktopBridge()?.setZoom) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (event.key === '=' || event.key === '+') {
        event.preventDefault();
        setZoomPercent((z) => clampZoomPercent(z + ZOOM_STEP_PERCENT));
      } else if (event.key === '-') {
        event.preventDefault();
        setZoomPercent((z) => clampZoomPercent(z - ZOOM_STEP_PERCENT));
      } else if (event.key === '0') {
        event.preventDefault();
        setZoomPercent(100);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return {
    zoomPercent,
    changeZoom,
    zoomIn: () => changeZoom(zoomPercent + ZOOM_STEP_PERCENT),
    zoomOut: () => changeZoom(zoomPercent - ZOOM_STEP_PERCENT),
    resetZoom: () => changeZoom(100),
  };
}
