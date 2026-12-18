import { Download, Sparkles, X, Laptop, Store, Smartphone, Monitor } from 'lucide-react';
import { downloadPlatformInstaller } from '@/lib/native-download-client';
import type { Pos } from '../use-offline-pos';

/** Install the desktop or mobile app. */
export function InstallAppModal({ pos }: { pos: Pos }) {
  const {
    notify, storagePersistence, installEnvironment, installPrompt, nativeModalOpen,
    setNativeModalOpen, activePlatformTab, setActivePlatformTab, nativeDownloads,
    triggerDirectInstall,
  } = pos;
  if (!nativeModalOpen) return null;
  return (
    <div
      className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={e => { if (e.target === e.currentTarget) setNativeModalOpen(false); }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="pos-native-modal-title"
        className="w-full max-w-3xl max-h-[92vh] overflow-hidden flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl animate-in zoom-in-95"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-blue)] text-white shadow-md shadow-slate-900/10">
              <Download size={20} />
            </div>
            <div>
              <h2 id="pos-native-modal-title" className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                OlaiBooks App Downloads
                <span className="rounded-full bg-[var(--brand-blue-soft)] text-[var(--brand-blue-hover)] text-[10px] font-bold px-2 py-0.5">OFFLINE POS</span>
              </h2>
              <p className="text-xs text-slate-500">
                Download the installer for your device. Available files are linked directly from the latest release.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNativeModalOpen(false)}
            aria-label="Close modal"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Quick 1-Click Banner */}
        <div className="px-6 pt-4">
          {installEnvironment === 'installed' ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
              <p className="text-sm font-bold">OlaiBooks is installed</p>
              <p className="mt-1 text-xs">This app is running in its installed window.</p>
            </div>
          ) : installPrompt ? (
            <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 p-4 text-white shadow-md">
              <div>
                <p className="text-sm font-bold flex items-center gap-1.5"><Sparkles size={16} /> Install OlaiBooks</p>
                <p className="text-xs text-blue-100 mt-0.5">Your browser will ask you to confirm installation.</p>
              </div>
              <button
                onClick={triggerDirectInstall}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-[var(--brand-blue-hover)] shadow hover:bg-[var(--brand-blue-soft)] active:scale-95 transition-all whitespace-nowrap"
              >
                <Sparkles size={14} /> Install App Now
              </button>
            </div>
          ) : installEnvironment === 'ios-browser' ? (
            <div className="rounded-xl border border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] p-4 text-blue-950">
              <p className="text-sm font-bold">Add OlaiBooks to your Home Screen</p>
              <p className="mt-1 text-xs">In Safari, tap Share, choose Add to Home Screen, then tap Add. iOS does not provide a website-triggered install prompt.</p>
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] p-4 text-blue-950">
              <p className="text-sm font-bold">Install from your browser</p>
              <p className="mt-1 text-xs">Choose Install app from your browser menu or address bar. Installation options vary by browser and device.</p>
            </div>
          )}
        </div>

        <div className="px-6 pt-3">
          <div className={`flex items-center justify-between rounded-xl border p-3 text-xs ${storagePersistence === 'persistent' ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-950'}`} role="status" aria-live="polite">
            <div>
              <p className="font-semibold">{storagePersistence === 'checking' ? 'Checking device storage…' : storagePersistence === 'persistent' ? 'Device storage is protected' : 'Device storage is not protected yet'}</p>
              <p className="mt-1">{storagePersistence === 'persistent' ? 'Your bills are kept safely on this device. Download a backup now and then.' : 'Install the app, or allow storage in Settings → Permissions. Until then, download a backup regularly.'}</p>
            </div>
            <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${storagePersistence === 'persistent' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>{storagePersistence === 'persistent' ? 'Protected' : storagePersistence === 'checking' ? 'Checking' : 'Backup advised'}</span>
          </div>
        </div>

        {/* Platform Selector Tabs */}
        <div className="flex border-b border-slate-200 px-6 pt-3 gap-2 overflow-x-auto text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActivePlatformTab('android')}
            className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 whitespace-nowrap transition ${activePlatformTab === 'android' ? 'border-[var(--brand-blue)] text-[var(--brand-blue)]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
          >
            <Smartphone size={15} /> Android (APK)
          </button>
          <button
            type="button"
            onClick={() => setActivePlatformTab('windows')}
            className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 whitespace-nowrap transition ${activePlatformTab === 'windows' ? 'border-[var(--brand-blue)] text-[var(--brand-blue)]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
          >
            <Monitor size={15} /> Windows (.EXE)
          </button>
          <button
            type="button"
            onClick={() => setActivePlatformTab('mac')}
            className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 whitespace-nowrap transition ${activePlatformTab === 'mac' ? 'border-[var(--brand-blue)] text-[var(--brand-blue)]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
          >
            <Laptop size={15} /> macOS (.DMG)
          </button>
          <button
            type="button"
            onClick={() => setActivePlatformTab('ios')}
            className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 whitespace-nowrap transition ${activePlatformTab === 'ios' ? 'border-[var(--brand-blue)] text-[var(--brand-blue)]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
          >
            <Store size={15} /> iPad &amp; iPhone
          </button>
        </div>

        {/* Modal Body / Tab Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          <div className={`flex items-center justify-between rounded-xl border p-3 ${nativeDownloads?.release ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
            <div>
              <p className="font-semibold text-slate-800">{nativeDownloads?.release ? `Latest release: ${nativeDownloads.release.name}` : nativeDownloads?.unavailable ? 'Download status is temporarily unavailable' : 'Checking published downloads…'}</p>
              <p className="mt-0.5 text-slate-600">Download buttons fetch the newest installer published for your device.</p>
            </div>
          </div>

          {activePlatformTab === 'android' && (
            <div className="space-y-4">
              {nativeDownloads?.downloads.android ? (
                <button
                  type="button"
                  onClick={() => void downloadPlatformInstaller('android').then(r => { if (!r.ok && r.message) notify('warning', 'Download unavailable', r.message); })}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:border-[var(--brand-blue-border)] hover:shadow-md cursor-pointer"
                >
                  <span><strong className="block text-sm text-slate-900">OlaiBooks for Android</strong><span className="mt-1 block text-slate-500">APK installer · {nativeDownloads.downloads.android.name}</span></span><span className="rounded-lg bg-[var(--brand-blue)] px-4 py-2.5 font-bold text-white">Download APK</span>
                </button>
              ) : <div className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="text-sm font-bold text-slate-900">Android app installer</h3><p className="mt-2 text-slate-600">An APK download will show here after it is included in a published release. For now, open OlaiBooks in Chrome and choose <strong>Install app</strong> from the browser menu.</p></div>}
            </div>
          )}

          {activePlatformTab === 'windows' && (
            <div className="space-y-4">
              {nativeDownloads?.downloads.windows ? (
                <button
                  type="button"
                  onClick={() => void downloadPlatformInstaller('windows').then(r => { if (!r.ok && r.message) notify('warning', 'Download unavailable', r.message); })}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:border-[var(--brand-blue-border)] hover:shadow-md cursor-pointer"
                >
                  <span><strong className="block text-sm text-slate-900">OlaiBooks for Windows</strong><span className="mt-1 block text-slate-500">Windows installer · {nativeDownloads.downloads.windows.name}</span></span><span className="rounded-lg bg-[var(--brand-blue)] px-4 py-2.5 font-bold text-white">Download EXE</span>
                </button>
              ) : <div className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="text-sm font-bold text-slate-900">Windows installer</h3><p className="mt-2 text-slate-600">The Windows installer will be available here after the first native release is published.</p></div>}
            </div>
          )}

          {activePlatformTab === 'mac' && (
            <div className="space-y-4">
              {nativeDownloads?.downloads.mac ? (
                <button
                  type="button"
                  onClick={() => void downloadPlatformInstaller('mac').then(r => { if (!r.ok && r.message) notify('warning', 'Download unavailable', r.message); })}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:border-[var(--brand-blue-border)] hover:shadow-md cursor-pointer"
                >
                  <span><strong className="block text-sm text-slate-900">OlaiBooks for macOS</strong><span className="mt-1 block text-slate-500">Disk image · {nativeDownloads.downloads.mac.name}</span></span><span className="rounded-lg bg-[var(--brand-blue)] px-4 py-2.5 font-bold text-white">Download DMG</span>
                </button>
              ) : <div className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="text-sm font-bold text-slate-900">macOS installer</h3><p className="mt-2 text-slate-600">The macOS disk image will be available after a release is built on macOS. Safari users can also add the web app to the Dock.</p></div>}
            </div>
          )}

          {activePlatformTab === 'ios' && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900">Install on iPhone or iPad</h3>
              {(process.env.NEXT_PUBLIC_IOS_APPSTORE_URL || process.env.NEXT_PUBLIC_IOS_TESTFLIGHT_URL) ? (
                <div className="space-y-2.5">
                  {process.env.NEXT_PUBLIC_IOS_APPSTORE_URL && (
                    <a
                      href={process.env.NEXT_PUBLIC_IOS_APPSTORE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-[var(--brand-blue-border)] hover:shadow-md transition"
                    >
                      <span>
                        <strong className="block text-sm text-slate-900">OlaiBooks for iPhone &amp; iPad</strong>
                        <span className="mt-0.5 block text-slate-500">Official Apple App Store release</span>
                      </span>
                      <span className="rounded-lg bg-[var(--brand-blue)] px-4 py-2 font-bold text-white">App Store</span>
                    </a>
                  )}
                  {process.env.NEXT_PUBLIC_IOS_TESTFLIGHT_URL && (
                    <a
                      href={process.env.NEXT_PUBLIC_IOS_TESTFLIGHT_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-[var(--brand-blue-border)] hover:shadow-md transition"
                    >
                      <span>
                        <strong className="block text-sm text-slate-900">TestFlight Beta (iOS / iPadOS)</strong>
                        <span className="mt-0.5 block text-slate-500">Early-access native build via Apple TestFlight</span>
                      </span>
                      <span className="rounded-lg border border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] px-4 py-2 font-bold text-[var(--brand-blue-hover)]">Join TestFlight</span>
                    </a>
                  )}
                </div>
              ) : (
                <>
                  <p className="text-slate-600">iOS does not allow a website to install a standalone app from a direct .ipa download. Install through the App Store or TestFlight when published, or add OlaiBooks to your Home Screen from Safari.</p>
                  <ol className="list-decimal list-inside space-y-1 text-slate-600"><li>Open the OlaiBooks website in Safari.</li><li>Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.</li><li>Tap <strong>Add</strong> to launch OlaiBooks from your Home Screen.</li></ol>
                  <p className="rounded-lg bg-[var(--brand-blue-soft)] p-3 text-[var(--brand-blue-hover)]">Set <code>NEXT_PUBLIC_IOS_APPSTORE_URL</code> or <code>NEXT_PUBLIC_IOS_TESTFLIGHT_URL</code> after your Xcode / Capacitor build is uploaded to App Store Connect.</p>
                </>
              )}
            </div>
          )}

        </div>
        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-6 py-3.5">
          <span className="text-[11px] text-slate-500">
            Guide: <span className="font-semibold text-[var(--brand-blue)]">docs/NATIVE_APP_CONVERSION_GUIDE.md</span>
          </span>
          <button
            type="button"
            onClick={() => setNativeModalOpen(false)}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition"
          >
            Close Hub
          </button>
        </div>
      </section>
    </div>
  );
}
