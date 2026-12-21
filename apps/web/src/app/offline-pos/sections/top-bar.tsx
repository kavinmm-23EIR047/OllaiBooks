import {
  ChevronRight, CircleHelp, Cloud, Download, Menu, ShoppingCart, Sparkles, Wifi, WifiOff, RefreshCw,
  ShieldCheck, Calculator, Lock,
} from 'lucide-react';
import { money } from '../pos-shared';
import type { Pos } from '../use-offline-pos';

/** Top bar shown above every screen. */
export function TopBar({ pos, onOpenAiChat }: { pos: Pos; onOpenAiChat?: () => void }) {
  const {
    shop, features, cart, tab, setTab, online, notify, mobileMenu, setMobileMenu, sidebarCollapsed,
    setSidebarCollapsed, setMobileCartOpen, setCalculatorOpen, syncingSales, cloudDb, cloudDbBusy,
    hasCounterPin, setCounterLocked, setPinInput, setPinError, setNativeModalOpen, total,
    storageChoice, syncMode, cloudActive, pendingCount, requestSync, navItems, navIdFor,
  } = pos;
  return (
    <header className="pos-topbar">
      <button
        className="pos-icon-button pos-menu-button"
        onClick={() => {
          setSidebarCollapsed(false);
          setMobileMenu(!mobileMenu);
        }}
        aria-label="Toggle menu"
      >
        <Menu size={20} />
      </button>
      {sidebarCollapsed && (
        <button
          type="button"
          className="pos-icon-button pos-sidebar-expand"
          onClick={() => setSidebarCollapsed(false)}
          aria-label="Expand sidebar"
          title="Open sidebar"
        >
          <ChevronRight size={18} />
        </button>
      )}
      <div className="pos-crumb">
        {shop.name} <span>/</span> <b>{navItems.find(n => n.id === navIdFor(tab))?.label}</b>
      </div>

      <button
        type="button"
        onClick={() => setNativeModalOpen(true)}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--brand-blue-border)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-blue-hover)] shadow-sm hover:bg-[var(--brand-blue-soft)] active:scale-95 transition-all whitespace-nowrap"
        title="Convert and install native app for Android APK, Windows, Mac, or iOS"
      >
        <Download size={15} /> <span className="pos-btn-label">Get App</span>
      </button>

      {features.calculator && (
        <button type="button" onClick={() => setCalculatorOpen(true)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 whitespace-nowrap" aria-label="Open calculator">
          <Calculator size={15} /> <span className="pos-btn-label">Calculator</span>
        </button>
      )}

      {onOpenAiChat && (
        <button
          type="button"
          onClick={onOpenAiChat}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-blue-hover)] shadow-sm hover:bg-[var(--brand-blue)] hover:text-white transition-all whitespace-nowrap"
          title="Open OlaiBooks AI Chatbot"
          aria-label="Open AI Chatbot"
        >
          <Sparkles size={15} /> <span className="pos-btn-label">Ask AI</span>
        </button>
      )}

      {hasCounterPin && (
        <button
          type="button"
          onClick={() => { setPinInput(''); setPinError(''); setCounterLocked(true); }}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-amber-50 hover:text-amber-800 hover:border-amber-200 transition whitespace-nowrap"
          title="Lock counter screen with PIN"
        >
          <Lock size={14} /> <span className="pos-btn-label">Lock</span>
        </button>
      )}

      {/* Quick Mobile Cart Pill Button */}
      {cart.length > 0 && (
        <button
          onClick={() => { setTab('billing'); setMobileCartOpen(prev => (tab === 'billing' ? !prev : true)); }}
          className="pos-mobile-cart-toggle md:hidden flex items-center gap-2 rounded-full bg-[var(--brand-blue)] px-4 py-2 text-xs font-bold text-white shadow-lg whitespace-nowrap"
        >
          <ShoppingCart size={15} />
          <span>{cart.reduce((a, b) => a + b.quantity, 0)} items</span>
          <span>· {money(total)}</span>
          <span className="ml-1 rounded-full bg-white/20 px-2 py-0.5 text-[11px]">Bill &amp; Pay →</span>
        </button>
      )}

      <button
        type="button"
        onClick={requestSync}
        className={`pos-connection ${!online ? 'disconnected' : !cloudActive ? 'connected' : pendingCount || syncingSales ? 'pending' : 'connected'}`}
        title={
          !online
            ? 'Offline mode — bills are saved locally on this device'
            : storageChoice === 'local'
              ? 'Local device only · Nothing is uploaded to the cloud. Switch to Local + Cloud in Backup & Help if needed.'
              : !cloudDb?.configured
                ? 'Setting Cloud not connected yet. Open Backup & Help to paste your Postgres URL.'
                : `Click to sync compressed sales, invoices & reports to Setting Cloud (${syncMode === 'auto' ? 'Automatic' : 'Manual'})`
        }
      >
        {!online ? (
          <WifiOff size={15} />
        ) : !cloudActive ? (
          <ShieldCheck size={15} />
        ) : syncingSales || cloudDbBusy === 'sync' ? (
          <RefreshCw size={15} className="animate-spin" />
        ) : pendingCount ? (
          <Cloud size={15} />
        ) : (
          <Wifi size={15} />
        )}
        <span>
          {!online
            ? 'Offline · Saved on device'
            : storageChoice === 'local'
              ? 'Online · Local Only'
              : !cloudDb?.configured
                ? 'Local + Cloud · Setup'
                : syncingSales || cloudDbBusy === 'sync'
                  ? 'Setting Cloud · Syncing…'
                  : pendingCount
                    ? `Setting Cloud (${syncMode === 'auto' ? 'Auto' : 'Manual'})`
                    : `Setting Cloud · ${syncMode === 'auto' ? 'Auto Synced' : 'Manual'}`}
        </span>
        {cloudActive && pendingCount > 0 && <i className="pos-connection-count">{pendingCount}</i>}
      </button>

      <div className="pos-date">
        {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
      </div>

      <button
        className="pos-help"
        onClick={() => notify('info', 'How OlaiBooks keeps your data safe', 'Every bill, product and customer is saved instantly on this device in an encrypted vault, works without internet, and syncs to your cloud workspace when you’re online.', { duration: 8000 })}
        title="Help & Info"
      >
        <CircleHelp size={17} />
      </button>
    </header>
  );
}
