import { Check, ChevronsUpDown, LogOut, MessageCircle, PanelLeftClose, Phone } from 'lucide-react';
import { signOutPosSession } from '@/lib/offline-auth';
import type { Pos } from '../use-offline-pos';
import { t, useLanguage } from '../language';

/** Left sidebar: workspace switcher, section links and the bottom account area. */
export function Sidebar({ pos }: { pos: Pos }) {
  const {
    router, workspaces, activeTenantId, workspaceMenuOpen, setWorkspaceMenuOpen, shop,
    tab, setTab, online, mobileMenu, setMobileMenu, sidebarCollapsed, setSidebarCollapsed,
    lastSyncedAt, vaultEncrypted, openOrderTab, handleSwitchWorkspace, resolvedShopState,
    pendingCount, navGroups, navIdFor,
  } = pos;
  useLanguage();
  return (
    <aside className={`pos-sidebar ${mobileMenu ? 'pos-sidebar-open' : ''} ${sidebarCollapsed ? 'pos-sidebar-collapsed' : ''}`}>
      <div className="pos-sidebar-header">
        {/* Multi-Tenant Workspace Selector */}
        <div className="relative flex-1 min-w-0">
          <button
            onClick={() => setWorkspaceMenuOpen(!workspaceMenuOpen)}
            className="pos-store-select w-full text-left cursor-pointer hover:border-[var(--brand-blue)] transition"
            title="Switch shop"
          >
            <div className={`pos-store-avatar ${shop.logo ? 'has-logo' : ''}`}>
              {shop.logo ? <img src={shop.logo} alt={`${shop.name} logo`} /> : shop.name.slice(0, 1).toUpperCase()}
            </div>
            <span>
              <b>{shop.name}</b>
              <small>{shop.gstin || resolvedShopState?.name || 'Tap to switch store'}</small>
            </span>
            <ChevronsUpDown size={15} />
          </button>

          {workspaceMenuOpen && (
            <div className="absolute top-full left-0 right-0 z-30 mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
              <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                {t('Your shops')}
              </div>
              {workspaces.map(wp => (
                <button
                  key={wp.tenantId}
                  onClick={() => handleSwitchWorkspace(wp.tenantId)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                      wp.tenantId === activeTenantId ? 'bg-[var(--brand-blue-soft)] font-bold text-[var(--brand-blue-hover)]' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                >
                  <span className="truncate">{wp.tenantName}</span>
                  {wp.tenantId === activeTenantId && <Check size={14} className="text-[var(--brand-blue)]" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <nav className="pos-nav" aria-label="Main">
        {navGroups.map(group => (
          <div key={group.label} className="pos-nav-group">
            <div className="pos-nav-label">{t(group.label)}</div>
            {group.items.map(item => {
              const Icon = item.icon;
              const active = navIdFor(tab) === item.id;
              const badge = item.id === 'all-orders' ? pendingCount : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    if (item.id === 'all-orders') openOrderTab('all-orders');
                    else setTab(item.id);
                    setMobileMenu(false);
                  }}
                  className={`pos-nav-item ${active ? 'active' : ''}`}
                >
                  <Icon size={18} />
                  <span>{t(item.label)}</span>
                  {badge > 0 && <i title={`${badge} bill${badge === 1 ? '' : 's'} waiting to sync`}>{badge}</i>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="pos-sidebar-bottom">
        <div className={`pos-sidebar-note ${online ? '' : 'is-offline'}`} title={vaultEncrypted ? 'Your data is encrypted on this device' : 'Your data is saved on this device'}>
          <span className="pos-dot" />
          {!online
            ? t('Offline · {n} waiting', { n: pendingCount })
            : pendingCount
              ? t('{n} waiting', { n: pendingCount })
              : lastSyncedAt ? t('Synced {time}', { time: new Date(lastSyncedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }) : t('Saved on this device')}
        </div>
        <div className="pos-side-links">
          <button type="button" className="pos-signout" onClick={() => { signOutPosSession(); router.replace('/login'); }}><LogOut size={16} /> {t('Sign out')}</button>
          <a href="tel:+919600732162" title={`${t('Call us')}: +91 96007 32162`} aria-label={t('Call us')}><Phone size={16} /></a>
          <a href="https://wa.me/919600732162" target="_blank" rel="noreferrer" title="WhatsApp" aria-label="WhatsApp"><MessageCircle size={16} /></a>
          <button type="button" title="Hide menu" aria-label="Hide menu" onClick={() => { setSidebarCollapsed(true); setMobileMenu(false); }}><PanelLeftClose size={16} /></button>
        </div>
      </div>
    </aside>
  );
}
