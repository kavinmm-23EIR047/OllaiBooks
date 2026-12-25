import {
  Calculator, Cloud, Download, Lock, Menu, PanelLeftOpen, Plus, RefreshCw, ShieldCheck, Sparkles, Wifi, WifiOff,
} from 'lucide-react';
import type { Pos } from '../use-offline-pos';
import { t, useLanguage } from '../language';
import { LanguageMenu } from './language-menu';

/** Top bar shown above every screen. */
export function TopBar({ pos, onOpenAiChat }: { pos: Pos; onOpenAiChat?: () => void }) {
  const {
    shop, features, tab, setTab, online, mobileMenu, setMobileMenu, sidebarCollapsed, setSidebarCollapsed,
    setCalculatorOpen, syncingSales, cloudDb, cloudDbBusy, hasCounterPin, setCounterLocked, setPinInput, setPinError,
    setNativeModalOpen, storageChoice, syncMode, cloudActive, pendingCount, requestSync, navItems, navIdFor, lastSyncedAt,
  } = pos;
  useLanguage();
  const syncing = syncingSales || cloudDbBusy === 'sync';
  const status = !online
    ? { icon: <WifiOff size={15} />, text: 'Offline', cls: 'disconnected', title: 'No internet. Keep billing: every bill is saved on this device.' }
    : storageChoice === 'local'
      ? { icon: <ShieldCheck size={15} />, text: 'On this device', cls: 'connected', title: 'Bills are saved on this device only. You can turn on cloud copy in Backup & Help.' }
      : !cloudDb?.configured
        ? { icon: <Cloud size={15} />, text: 'Set up cloud', cls: 'pending', title: 'Cloud copy is not connected yet. Open Backup & Help to connect it.' }
        : syncing
          ? { icon: <RefreshCw size={15} className="animate-spin" />, text: 'Syncing…', cls: 'pending', title: 'Sending new bills to your cloud.' }
          : pendingCount
            ? { icon: <Cloud size={15} />, text: '{n} to sync', cls: 'pending', title: `Click to send new bills to your cloud (${syncMode === 'auto' ? 'also happens by itself' : 'manual'}).` }
            : { icon: <Wifi size={15} />, text: 'Synced', cls: 'connected', title: 'All bills are in your cloud.' };
  return (
    <header className="pos-topbar">
      <button
        type="button"
        className="pos-icon-button pos-menu-button"
        onClick={() => { setSidebarCollapsed(false); setMobileMenu(!mobileMenu); }}
        aria-label="Open menu"
      >
        <Menu size={20} />
      </button>
      {sidebarCollapsed && (
        <button type="button" className="pos-icon-button pos-sidebar-expand" onClick={() => setSidebarCollapsed(false)} aria-label="Show menu" title="Show menu">
          <PanelLeftOpen size={18} />
        </button>
      )}
      <div className="pos-crumb"><b>{t(navItems.find(item => item.id === navIdFor(tab))?.label || '')}</b><span>{shop.name}{online && !pendingCount && lastSyncedAt ? <small>{t('Synced {time}', { time: new Date(lastSyncedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) })}</small> : null}</span></div>

      <div className="tb-actions">
        {features.billing && tab !== 'billing' && (
          <button type="button" className="tb-btn main" onClick={() => setTab('billing')} title="New bill"><Plus size={16} /><span>{t('New bill')}</span></button>
        )}
        <LanguageMenu />
        {features.calculator && (
          <button type="button" className="tb-btn" onClick={() => setCalculatorOpen(true)} aria-label="Calculator" title="Calculator"><Calculator size={16} /><span>{t('Calculator')}</span></button>
        )}
        {onOpenAiChat && (
          <button type="button" className="tb-btn" onClick={onOpenAiChat} aria-label="Ask AI" title="Ask about sales, stock and profit"><Sparkles size={16} /><span>{t('Ask AI')}</span></button>
        )}
        <button type="button" className="tb-btn icon" onClick={() => setNativeModalOpen(true)} aria-label="Get the app" title="Get the app for Windows, Mac or phone"><Download size={16} /></button>
        {hasCounterPin && (
          <button type="button" className="tb-btn icon" onClick={() => { setPinInput(''); setPinError(''); setCounterLocked(true); }} aria-label="Lock counter" title="Lock the counter with your PIN"><Lock size={16} /></button>
        )}
        <button type="button" onClick={requestSync} className={`tb-status ${status.cls}`} title={status.title}>
          {status.icon}
          <span>{cloudActive && pendingCount > 0 && !syncing ? t(online ? '{n} to sync' : '{n} waiting', { n: pendingCount }) : t(status.text, { n: pendingCount })}</span>
        </button>
      </div>
    </header>
  );
}
