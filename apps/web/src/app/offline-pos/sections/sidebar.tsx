import { BadgeCheck, Check, ChevronsUpDown, LogOut, PanelLeftClose } from 'lucide-react';
import { signOutPosSession } from '@/lib/offline-auth';
import type { Pos } from '../use-offline-pos';
import { t, useLanguage } from '../language';

/** Left sidebar: shop logo and name with the hide button, page links with settings at the bottom, sign out. */
export function Sidebar({ pos }: { pos: Pos }) {
  const {
    router, workspaces, activeTenantId, workspaceMenuOpen, setWorkspaceMenuOpen, shop,
    tab, setTab, mobileMenu, setMobileMenu, sidebarCollapsed, setSidebarCollapsed,
    vaultEncrypted, openOrderTab, handleSwitchWorkspace,
    pendingCount, navGroups, navIdFor,
  } = pos;
  useLanguage();
  const manyShops = workspaces.length > 1;
  return (
    <aside className={`pos-sidebar ${mobileMenu ? 'pos-sidebar-open' : ''} ${sidebarCollapsed ? 'pos-sidebar-collapsed' : ''}`}>
      <div className="pos-sidebar-header">
        {/* Multi-Tenant Workspace Selector */}
        <div className="relative flex-1 min-w-0">
          <button
            type="button"
            disabled={!manyShops}
            onClick={() => setWorkspaceMenuOpen(!workspaceMenuOpen)}
            className="pos-store-select"
            aria-expanded={manyShops ? workspaceMenuOpen : undefined}
            title={[shop.name, shop.gstin && `GSTIN ${shop.gstin}`, vaultEncrypted ? 'Your data is encrypted on this device' : 'Your data is saved on this device'].filter(Boolean).join('\n')}
          >
            {shop.logo
              ? <span className="pos-store-logo"><img src={shop.logo} alt="" /></span>
              : <span className="pos-store-avatar">{shop.name.slice(0, 1).toUpperCase()}</span>}
            <span className="pos-store-copy">
              <b title={shop.name}>{shop.name}</b>
              <small><BadgeCheck size={12} aria-hidden="true" />Powered by OlaiBooks</small>
            </span>
            {manyShops && <ChevronsUpDown size={14} />}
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
        <button type="button" className="pos-hide-menu" title="Hide menu" aria-label="Hide menu" onClick={() => { setSidebarCollapsed(true); setMobileMenu(false); }}><PanelLeftClose size={18} /></button>
      </div>

      <nav className="pos-nav" aria-label="Main">
        {navGroups.map(group => (
          <div key={group.items[0].id} className="pos-nav-group">
            {group.label && <div className="pos-nav-label">{t(group.label)}</div>}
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
        <button type="button" className="pos-signout" onClick={() => { signOutPosSession(); router.replace('/login'); }}><LogOut size={18} /><span>{t('Sign out')}</span></button>
      </div>
    </aside>
  );
}
