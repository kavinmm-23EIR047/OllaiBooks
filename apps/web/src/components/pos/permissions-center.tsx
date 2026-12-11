'use client';

import * as React from 'react';
import { Camera, CheckCircle2, FolderDown, HardDrive, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  PERMISSION_INFO,
  checkAllPermissions,
  devicePlatform,
  howToAllow,
  requestPermission,
  type PermissionKey,
  type PermissionMap,
  type PermissionState,
} from '@/lib/device-permissions';

const ORDER: PermissionKey[] = ['storage', 'files', 'camera'];
const ICONS: Record<PermissionKey, React.ElementType> = { storage: HardDrive, files: FolderDown, camera: Camera };

const INITIAL: PermissionMap = { storage: 'checking', files: 'checking', camera: 'checking' };

/** Live permission status; re-checks when the user comes back from phone/computer settings. */
export function useDevicePermissions() {
  const [state, setState] = React.useState<PermissionMap>(INITIAL);
  const refresh = React.useCallback(async () => {
    try { setState(await checkAllPermissions()); } catch { /* keep last known */ }
  }, []);
  React.useEffect(() => {
    void refresh();
    const onFocus = () => { void refresh(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [refresh]);
  const request = React.useCallback(async (key: PermissionKey) => {
    setState((s) => ({ ...s, [key]: 'checking' }));
    const next = await requestPermission(key);
    setState((s) => ({ ...s, [key]: next }));
    return next;
  }, []);
  return { state, refresh, request };
}

function label(key: PermissionKey, s: PermissionState) {
  if (s === 'checking') return 'Checking…';
  if (s === 'granted') return 'Allowed';
  if (s === 'denied') return 'Blocked';
  if (s === 'prompt') return 'Not allowed yet';
  if (key === 'files') return 'Downloads folder';
  if (key === 'camera') return 'Photo picker';
  return 'Not available';
}

function note(key: PermissionKey, s: PermissionState) {
  if (s !== 'unsupported') return null;
  if (key === 'files') return 'In a browser, backups and invoices are saved to your Downloads folder.';
  if (key === 'camera') return 'No live camera here. “Take photo” opens your camera or gallery instead.';
  return 'This browser cannot protect storage. Download a backup regularly.';
}

export function PermissionsCenter({ compact = false, onAllowed }: { compact?: boolean; onAllowed?: (key: PermissionKey) => void }) {
  const { state, request } = useDevicePermissions();
  const platform = devicePlatform();
  const pending = ORDER.filter((k) => state[k] === 'prompt');
  const blocked = ORDER.filter((k) => state[k] === 'denied');
  const allGood = !pending.length && !blocked.length && ORDER.every((k) => state[k] !== 'checking');

  const allowAll = async () => {
    for (const key of pending) {
      const res = await request(key);
      if (res === 'granted') onAllowed?.(key);
    }
  };

  return (
    <div className={`pos-perm ${compact ? 'compact' : ''}`}>
      <div className={`pos-perm-summary ${blocked.length ? 'bad' : pending.length ? 'warn' : 'ok'}`} role="status" aria-live="polite">
        {blocked.length ? <ShieldAlert size={18} /> : <ShieldCheck size={18} />}
        <div>
          <b>{blocked.length ? `${blocked.length} permission${blocked.length === 1 ? ' is' : 's are'} blocked` : pending.length ? `${pending.length} permission${pending.length === 1 ? '' : 's'} to allow` : allGood ? 'All set on this device' : 'Checking this device…'}</b>
          <span>{blocked.length ? 'Follow the steps below to switch it back on.' : pending.length ? 'Allow once — OllaiBooks never asks for location, contacts or microphone.' : 'Bills, backups and bill photos will work without interruptions.'}</span>
        </div>
        {pending.length > 0 && (
          <button type="button" className="pos-primary-action" onClick={() => void allowAll()}>Allow {pending.length > 1 ? 'all' : ''}</button>
        )}
      </div>

      <ul className="pos-perm-list">
        {ORDER.map((key) => {
          const s = state[key];
          const Icon = ICONS[key];
          const extra = note(key, s);
          return (
            <li key={key} className={`pos-perm-row is-${s}`}>
              <span className="pos-perm-icon"><Icon size={17} /></span>
              <div className="pos-perm-text">
                <b>{PERMISSION_INFO[key].title}</b>
                {!compact && <span>{PERMISSION_INFO[key].why}</span>}
                {s === 'denied' && <span className="pos-perm-fix">{howToAllow(key, platform)}</span>}
                {extra && !compact && <span className="pos-perm-note">{extra}</span>}
              </div>
              <span className={`pos-perm-pill is-${s}`}>
                {s === 'checking' ? <Loader2 size={12} className="animate-spin" /> : s === 'granted' ? <CheckCircle2 size={12} /> : null}
                {label(key, s)}
              </span>
              {(s === 'prompt' || s === 'denied') && (
                <button type="button" className="pos-perm-action" onClick={() => { void request(key).then((r) => { if (r === 'granted') onAllowed?.(key); }); }}>
                  {s === 'denied' ? 'Try again' : 'Allow'}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
