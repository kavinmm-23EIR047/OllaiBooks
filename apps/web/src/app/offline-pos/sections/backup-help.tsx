import {
  ArrowDownToLine, CircleHelp, Cloud, Download, Trash2, FileText, CheckCircle2, AlertCircle,
  RefreshCw, Smartphone, User, ShieldCheck, ExternalLink, Monitor, Share2,
} from 'lucide-react';
import { PageTabs } from '@/components/pos/page-tabs';
import {
  getDesktopBridge, isAndroidApp, nativePlatformLabel, shareMobileDocumentOrText, SUPPORT,
  safeSegment,
} from '@/lib/native-app';
import { formatAppVersionLabel } from '@/lib/app-version';
import { type WorkspaceItem } from '../pos-shared';
import type { Pos } from '../use-offline-pos';

/** Backup & Help screen: account, data on this device, backups and helpline. */
export function BackupHelpSection({ pos }: { pos: Pos }) {
  const {
    workspaces, activeTenantId, shop, products, sales, websiteOrders, tab, posSessionMode, notify,
    storageMode, lastSyncedAt, lastBackupAt, desktopPaths, cloudDb, currentAppVersion,
    checkingForUpdate, setCheckingForUpdate, account, mobileSavedFiles, refreshMobileFiles, helpTab,
    setHelpTab, syncMode, cloudActive, pendingCount, requestSync, liveSalesCount, exportBackup,
    wipeSalesConfirm, setWipeSalesConfirm, wipingSales, deleteAllSales, saveInvoiceToLaptop,
    backupAgeDays, billsSinceBackup, backupOverdue, renderOwnCloudDbCard,
  } = pos;
  if (tab !== 'help') return null;
  return (
    <section className="pos-section">
      <div className="pos-page-heading">
        <div>
          <div className="pos-eyebrow"><ShieldCheck size={14} /> YOUR ACCOUNT &amp; DATA</div>
          <h1>Account, data &amp; help<span>.</span></h1>
          <p>Who is signed in, where your invoices are saved, how safe your backups are, and how to reach us.</p>
        </div>
      </div>

      <PageTabs
        ariaLabel="Account and help sections"
        value={helpTab}
        onChange={setHelpTab}
        tabs={[
          { id: 'account', label: 'Account & support', icon: User },
          { id: 'data', label: 'Data on this device', icon: Monitor },
          { id: 'backup', label: 'Backups & cloud', icon: Cloud },
        ]}
      />

      <div className="pos-help-grid">
        {helpTab === 'account' && (<>
        {/* Account */}
        <div className="pos-data-card pos-help-card">
          <div className="pos-data-heading"><div><h2>Account</h2><span>This counter’s sign-in and subscription</span></div><User size={20} /></div>
          <dl className="pos-kv">
            <div><dt>Business</dt><dd>{shop.name}</dd></div>
            {shop.gstin && <div><dt>GSTIN</dt><dd>{shop.gstin}</dd></div>}
            <div><dt>Signed in as</dt><dd>{account?.name || '—'}{account?.email ? <small>{account.email}</small> : null}</dd></div>
            <div><dt>Sign-in type</dt><dd><span className={`pos-sync-chip ${posSessionMode === 'online' ? 'synced' : 'pending'}`}>{posSessionMode === 'online' ? 'Online sign-in' : 'Offline sign-in'}</span></dd></div>
            {(() => {
              const ws = workspaces.find(w => w.tenantId === activeTenantId) as (WorkspaceItem & { subscriptionEndsAt?: string }) | undefined;
              const offlineUntil = typeof window !== 'undefined' ? Number(sessionStorage.getItem('billdesk_pos_offline_expires_at') || 0) : 0;
              return (
                <>
                  {ws?.subscriptionEndsAt && <div><dt>Subscription valid till</dt><dd>{new Date(ws.subscriptionEndsAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</dd></div>}
                  {posSessionMode === 'offline' && offlineUntil > 0 && <div><dt>Offline access until</dt><dd>{new Date(offlineUntil).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}<small>Sign in online before this to keep billing.</small></dd></div>}
                </>
              );
            })()}
            <div><dt>App</dt><dd>{nativePlatformLabel()}</dd></div>
            <div><dt>Cloud sync</dt><dd>{pendingCount ? `${pendingCount} bill${pendingCount === 1 ? '' : 's'} waiting` : 'All bills synced'}{lastSyncedAt ? <small>Last sync {new Date(lastSyncedAt).toLocaleString('en-IN')}</small> : null}</dd></div>
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="pos-secondary-action" onClick={requestSync}><RefreshCw size={14} /> Sync now</button>
            <button
              type="button"
              className="pos-secondary-action"
              disabled={checkingForUpdate}
              onClick={async () => {
                setCheckingForUpdate(true);
                try {
                  const bridge = getDesktopBridge();
                  if (bridge?.checkForUpdates) {
                    const status = await bridge.checkForUpdates();
                    if (status?.status === 'up-to-date') {
                      notify('success', 'App is up to date', `Running ${formatAppVersionLabel(currentAppVersion)}.`);
                    } else if (status?.status === 'error') {
                      notify('warning', 'Update check failed', status.message || 'Check your internet connection.');
                    }
                  } else {
                    window.dispatchEvent(new CustomEvent('ob:manual-update-check'));
                    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
                      const reg = await navigator.serviceWorker.getRegistration();
                      await reg?.update().catch(() => undefined);
                    }
                    notify('info', 'Checking for updates…', `Current app version: ${formatAppVersionLabel(currentAppVersion)}`);
                  }
                } finally {
                  setCheckingForUpdate(false);
                }
              }}
            >
              <RefreshCw size={14} className={checkingForUpdate ? 'animate-spin' : ''} /> Check for updates
            </button>
          </div>
        </div>
        </>)}

        {helpTab === 'data' && (<>
        {/* Data on this device: live data (left) + backup location (right) */}
        {(() => {
          const folder = safeSegment(shop.name, 'My Business');
          const lastBackupLabel = lastBackupAt
            ? new Date(lastBackupAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
            : 'No backup yet';
          const savedPdfs = sales.filter(s => s.filePath).length;
          return (<>
        <div className="pos-data-card pos-help-card">
          <div className="pos-data-heading"><div><h2>Where your live data is</h2><span>The working copy of bills, stock and settings</span></div><Monitor size={20} /></div>
          {desktopPaths ? (
            <>
              <div className="pos-path-row">
                <div><b>App database (encrypted)</b><code title={desktopPaths.appData}>{desktopPaths.appData}</code><small>Holds your live bills, stock and settings. Don’t delete or move this folder.</small></div>
              </div>
              <div className="pos-path-row">
                <div><b>Invoice PDFs</b><code title={desktopPaths.invoices}>{desktopPaths.invoices}</code><small>Sorted into Year \ Month folders · {savedPdfs} of {sales.length} bills saved as PDF.</small></div>
                <button type="button" className="pos-secondary-action" onClick={() => void getDesktopBridge()?.openFolder('invoices', shop.name)}><ExternalLink size={14} /> Open</button>
              </div>
              {desktopPaths.data && (
                <div className="pos-path-row">
                  <div><b>Data in Excel (CSV)</b><code title={desktopPaths.data}>{desktopPaths.data}</code><small>Sales Bills, Sales Items, Customers, Products, Purchases, Purchase Items and Stock. Open them in Excel. Updated automatically after every change.</small></div>
                  <button type="button" className="pos-secondary-action" onClick={() => void getDesktopBridge()?.openFolder('data', shop.name)}><ExternalLink size={14} /> Open</button>
                </div>
              )}
              {sales.some(s => !s.filePath) && (
                <button
                  type="button"
                  className="pos-secondary-action mt-2"
                  onClick={async () => {
                    const missing = sales.filter(s => !s.filePath).slice(0, 200);
                    notify('sync', `Saving ${missing.length} invoice PDF${missing.length === 1 ? '' : 's'}…`, 'You can keep billing meanwhile.');
                    for (const s of missing) await saveInvoiceToLaptop(s);
                    notify('success', 'Invoice PDFs saved', desktopPaths.invoices, { action: { label: 'Open folder', onClick: () => { void getDesktopBridge()?.openFolder('invoices', shop.name); } } });
                  }}
                >
                  <FileText size={14} /> Save missing invoice PDFs
                </button>
              )}
            </>
          ) : isAndroidApp() ? (
            <>
              <div className="pos-path-row">
                <div><b>Encrypted vault on this phone (active)</b><code>{storageMode === 'indexeddb' ? 'App storage · AES-256 encrypted database' : 'App storage · local storage'}</code><small>{sales.length} bills, {products.length} products, {websiteOrders.length} cached website orders.</small></div>
              </div>
              <div className="pos-path-row">
                <div><b>Invoice files</b><code>{`Documents/OlaiBooks/${folder}/Invoices`}</code><small>{savedPdfs} of {sales.length} bills saved. If Documents is blocked on your phone, files go to App Storage/OlaiBooks/{folder}/Invoices.</small></div>
              </div>
            </>
          ) : (
            <>
              <div className="pos-path-row">
                <div><b>This browser (active)</b><code>Browser storage · encrypted IndexedDB</code><small>Saved inside this browser on this computer only. Clearing browser data or using another browser will not show these bills — keep backups.</small></div>
              </div>
              <div className="pos-path-row">
                <div><b>Invoice files</b><code>Downloads folder (when you save or print to PDF)</code><small>Install the desktop app to save every invoice automatically to Documents\OlaiBooks\{folder}\Invoices.</small></div>
              </div>
            </>
          )}
        </div>

        <div className="pos-data-card pos-help-card">
          <div className="pos-data-heading"><div><h2>Backup location</h2><span>Last backup: {lastBackupLabel}</span></div><ArrowDownToLine size={20} /></div>
          {desktopPaths ? (
            <>
              <div className="pos-path-row">
                <div><b>Automatic backups (ZIP · Excel · SQL)</b><code title={desktopPaths.backups}>{desktopPaths.backups}</code><small>Saved automatically after changes. The newest 30 full backups are kept.</small></div>
                <button type="button" className="pos-secondary-action" onClick={() => void getDesktopBridge()?.openFolder('backups', shop.name)}><ExternalLink size={14} /> Open</button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="pos-primary-action" onClick={() => void exportBackup({ silent: false })}><Download size={14} /> Back up now</button>
              </div>
              <p className="pos-help-note">Copy the Backups folder to a pen drive or Google Drive once a week, in case this laptop is lost.</p>
            </>
          ) : isAndroidApp() ? (
            <div className="space-y-2.5">
              <div className="pos-path-row">
                <div><b>Backups on this phone</b><code>{`Documents/OlaiBooks/${folder}/Backups`}</code><small>If Documents is blocked: App Storage/OlaiBooks/{folder}/Backups. Share a backup to WhatsApp or Drive to keep a copy off the phone.</small></div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="pos-primary-action"
                  onClick={() => void exportBackup({ silent: false })}
                >
                  <Download size={14} /> Back up to phone now
                </button>
                {sales.some(s => !s.filePath) && (
                  <button
                    type="button"
                    className="pos-secondary-action"
                    onClick={async () => {
                      const missing = sales.filter(s => !s.filePath).slice(0, 100);
                      notify('sync', `Saving ${missing.length} bill${missing.length === 1 ? '' : 's'} to phone…`, 'You can keep billing meanwhile.');
                      for (const s of missing) await saveInvoiceToLaptop(s);
                      await refreshMobileFiles();
                      notify('success', 'Offline invoices saved on phone', `Saved ${missing.length} bill file${missing.length === 1 ? '' : 's'}.`);
                    }}
                  >
                    <FileText size={14} /> Save missing invoices
                  </button>
                )}
                <button
                  type="button"
                  className="pos-secondary-action"
                  onClick={() => void refreshMobileFiles()}
                >
                  <RefreshCw size={14} /> Refresh files
                </button>
              </div>
              {mobileSavedFiles.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <b className="block text-xs text-slate-800">Saved files on this phone ({mobileSavedFiles.length})</b>
                  <div className="divide-y divide-slate-200/70">
                    {mobileSavedFiles.map(file => (
                      <div key={file.path} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                        <div className="min-w-0">
                          <b className="block truncate text-slate-900">{file.name}</b>
                          <small className="block truncate text-[11px] text-slate-500">{file.path}</small>
                        </div>
                        <button
                          type="button"
                          onClick={() => void shareMobileDocumentOrText({ title: file.name, text: `OlaiBooks offline file: ${file.path}` })}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700"
                        >
                          Share
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="pos-path-row">
                <div><b>Your browser’s Downloads folder</b><code>{'Downloads\\olaibooks-backup-YYYY-MM-DD-HH-MM.zip'}</code><small>Each “Back up now” downloads one ZIP (all records + Excel + SQL). Your browser decides the folder — usually Downloads.</small></div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="pos-primary-action" onClick={() => void exportBackup({ silent: false })}><Download size={14} /> Back up now</button>
              </div>
              <div className="pos-path-row">
                <div><b>With the desktop app (automatic)</b><code>{`Documents\\OlaiBooks\\${folder}\\Backups`}</code><small>Windows: This PC › Documents › OlaiBooks › {folder} › Backups · Mac: ~/Documents/OlaiBooks/{folder}/Backups</small></div>
              </div>
            </>
          )}
        </div>
          </>);
        })()}
        </>)}

        {helpTab === 'backup' && (<>
        {/* Backup awareness */}
        <div className={`pos-data-card pos-help-card ${backupOverdue ? 'pos-help-warn' : ''}`}>
          <div className="pos-data-heading"><div><h2>Backups</h2><span>Your safety net if this laptop is lost or reset</span></div><ArrowDownToLine size={20} /></div>
          <div className={`pos-backup-status ${backupOverdue ? 'warn' : 'ok'}`}>
            {backupOverdue ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
            <div>
              <b>{lastBackupAt ? `Last backup ${backupAgeDays === 0 ? 'today' : `${backupAgeDays} day${backupAgeDays === 1 ? '' : 's'} ago`}` : 'No backup yet'}</b>
              <span>{billsSinceBackup ? `${billsSinceBackup} bill${billsSinceBackup === 1 ? '' : 's'} not in a backup yet.` : 'All bills are in your latest backup.'}</span>
            </div>
          </div>
          <ul className="pos-help-list">
            <li>Keep one copy <b>off this laptop</b> — a pen drive or Google Drive — every week.</li>
            <li>{cloudActive ? `Local + Cloud active (${syncMode === 'auto' ? 'Automatic sync' : 'Manual sync — click Sync now when ready'}).` : 'Local device only — zero sales data sent to the cloud.'}</li>
            <li>To move to a new laptop: install the app, sign in online, then <b>Restore backup</b> in Store &amp; Tax Setup.</li>
          </ul>
          <button type="button" className="pos-primary-action mt-3" onClick={() => void exportBackup()}><ArrowDownToLine size={14} /> Back up now</button>
        </div>

        {/* Cloud architecture policy: Main cloud = login & subscription only; Setting Cloud = all sales, invoices & reports */}
        <div className="pos-data-card pos-help-card">
          <div className="pos-data-heading"><div><h2>Cloud data separation</h2><span>Main cloud = login &amp; subscription only · Sales &amp; reports = Setting Cloud only</span></div><ShieldCheck size={20} /></div>
          <div className="pos-backup-status ok">
            <CheckCircle2 size={18} />
            <div>
              <b>{cloudActive ? `Setting Cloud active (${syncMode === 'auto' ? 'Automatic' : 'Manual'}) · ${cloudDb?.host} / ${cloudDb?.database}` : 'Local-only storage · zero sales uploaded to cloud'}</b>
              <span>
                Main OlaiBooks server stores only your client tenant ID, email, password &amp; subscription (plus a temporary relay while online orders wait for delivery). All sales, invoices, website orders, reports, products, purchases &amp; stock stay on this device and sync only to your Setting Cloud Postgres below.
              </span>
            </div>
          </div>
          <ul className="pos-help-list">
            <li><b>Main Cloud:</b> Account login (tenant ID, email, password) and subscription status only.</li>
            <li><b>Setting Cloud (Your own Postgres):</b> Compressed storage for all sales, website orders, bills/invoices, reports, purchases, stock, products, reminders, and settings.</li>
          </ul>
        </div>

        {/* Optional: the shop's own Postgres database (Neon or any Postgres) */}
        {renderOwnCloudDbCard()}

        {/* Danger zone: wipe all shop bills before re-importing a cleaned history */}
        <div className="pos-data-card pos-help-card pos-help-warn">
          <div className="pos-data-heading"><div><h2>Delete all sales</h2><span>Start fresh before importing a cleaned sales file</span></div><Trash2 size={20} /></div>
          <ul className="pos-help-list">
            <li>Deletes <b>all {liveSalesCount.toLocaleString('en-IN')} shop bills</b> on this device{cloudActive ? ', and from your Setting Cloud on the next sync' : ''}. Counter bills made after your file was exported are deleted too.</li>
            <li>A full backup is saved first. If the backup fails, nothing is deleted.</li>
            <li>Products, purchases, stock, website orders and settings are kept.</li>
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              className="h-10 w-full max-w-[220px] rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-rose-400"
              value={wipeSalesConfirm}
              onChange={e => setWipeSalesConfirm(e.target.value)}
              placeholder="Type DELETE to confirm"
              aria-label="Type DELETE to confirm deleting all sales"
            />
            <button
              type="button"
              className="pos-secondary-action"
              style={{ color: '#be123c', borderColor: '#fecdd3' }}
              disabled={wipeSalesConfirm.trim().toUpperCase() !== 'DELETE' || wipingSales || !sales.length}
              onClick={() => void deleteAllSales()}
            >
              <Trash2 size={14} /> {wipingSales ? 'Saving backup…' : 'Back up & delete all sales'}
            </button>
          </div>
        </div>
        </>)}

        {helpTab === 'account' && (<>
        {/* Helpline */}
        <div className="pos-data-card pos-help-card">
          <div className="pos-data-heading"><div><h2>Need help?</h2><span>Real people, {SUPPORT.hours}</span></div><CircleHelp size={20} /></div>
          <div className="pos-helpline">
            <a href={SUPPORT.phoneHref}><Smartphone size={16} /><span><b>Call us</b>{SUPPORT.phone}</span></a>
            <a href={SUPPORT.whatsapp} target="_blank" rel="noreferrer"><Share2 size={16} /><span><b>WhatsApp</b>Fastest reply, send screenshots</span></a>
            <a href={`mailto:${SUPPORT.email}`}><FileText size={16} /><span><b>Email</b>{SUPPORT.email}</span></a>
          </div>
          <p className="pos-help-note">When you contact us, share your business name. Never share your password or PIN.</p>
        </div>
        </>)}
      </div>
    </section>
  );
}
