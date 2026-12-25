import { AlertCircle, CheckCircle2, Cloud, HardDrive, RefreshCw } from 'lucide-react';
import type { Pos } from '../use-offline-pos';

const when = (value: string | number) => new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Where the data is saved: one line for this device, one for the shop's own cloud. */
export function DashboardBackup({ pos }: { pos: Pos }) {
  const {
    online, lastBackupAt, cloudBackupError, localBackupError, cloudBusy, cloudDb, cloudDbBusy, setHelpTab, setTab,
    storageChoice, syncMode, pendingCount, exportBackup, autoDeviceBackup,
  } = pos;
  const cloudError = cloudDb?.lastError || cloudBackupError;
  const syncing = cloudBusy === 'backup' || cloudDbBusy === 'sync';
  const cloud = syncing ? 'Sending your data to the cloud…'
    : cloudError ? cloudError
    : storageChoice === 'local' ? 'Turned off. Bills stay on this device only.'
    : !cloudDb?.configured ? 'Not connected yet. Connect it to keep a second copy.'
    : !online ? 'No internet. New bills are safe here and go to the cloud later.'
    : pendingCount ? `${pendingCount} bill${pendingCount === 1 ? '' : 's'} waiting${syncMode === 'auto' ? ', sent by itself' : '. Press Sync in the top bar'}.`
    : cloudDb.lastSyncAt ? `Up to date. Last copy ${when(cloudDb.lastSyncAt)}.` : 'Connected.';
  const cloudOk = !cloudError && storageChoice !== 'local' && Boolean(cloudDb?.configured);
  return (
    <div className="db-backup">
      <div className={localBackupError ? 'warn' : ''} role="status">
        {localBackupError ? <AlertCircle size={18} /> : lastBackupAt ? <CheckCircle2 size={18} className="ok" /> : <HardDrive size={18} />}
        <span><b>This device</b><small>{localBackupError || (lastBackupAt ? `Last backup file ${when(lastBackupAt)}${autoDeviceBackup ? ', updated by itself' : ''}.` : 'Bills are saved here. No backup file made yet.')}</small></span>
        <button type="button" onClick={() => void exportBackup()}>Back up now</button>
      </div>
      <div className={cloudError ? 'warn' : ''} role="status">
        {syncing ? <RefreshCw size={18} className="animate-spin" /> : cloudError ? <AlertCircle size={18} /> : cloudOk ? <CheckCircle2 size={18} className="ok" /> : <Cloud size={18} />}
        <span><b>Your cloud</b><small>{cloud}</small></span>
        <button type="button" onClick={() => { setTab('help'); setHelpTab('backup'); }}>{cloudOk || storageChoice === 'local' ? 'Cloud settings' : 'Connect'}</button>
      </div>
    </div>
  );
}
