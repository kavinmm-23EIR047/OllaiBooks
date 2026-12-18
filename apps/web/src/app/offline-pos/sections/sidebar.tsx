import { BrandLogo } from '@/components/ui/brand-logo';
import { Check, ChevronDown, ChevronLeft, LogOut, ShieldCheck } from 'lucide-react';
import { signOutPosSession } from '@/lib/offline-auth';
import type { Pos } from '../use-offline-pos';

/** Left sidebar: brand, workspace switcher, section links and the bottom account area. */
export function Sidebar({ pos }: { pos: Pos }) {
  const {
    router, currentRoute, workspaces, activeTenantId, workspaceMenuOpen, setWorkspaceMenuOpen, shop,
    tab, setTab, online, mobileMenu, setMobileMenu, sidebarCollapsed, setSidebarCollapsed,
    lastSyncedAt, vaultEncrypted, openOrderTab, handleSwitchWorkspace, resolvedShopState,
    pendingCount, navGroups, navIdFor,
  } = pos;
  return (
    <aside className={`pos-sidebar ${mobileMenu ? 'pos-sidebar-open' : ''} ${sidebarCollapsed ? 'pos-sidebar-collapsed' : ''}`}>
      <div className="pos-sidebar-header">
        <a className="pos-brand" href={currentRoute}>
          <BrandLogo className="pos-brand-logo" />
          <span>
            <b>OlaiBooks</b>
            <small style={{ display: 'block', fontSize: 10, fontWeight: 600, letterSpacing: 0, opacity: 0.78, lineHeight: 1.25 }}>
              From palm leaves to digital accounting
            </small>
          </span>
        </a>
        <button
          type="button"
          className="pos-icon-button pos-sidebar-toggle"
          onClick={() => {
            setSidebarCollapsed(true);
            setMobileMenu(false);
          }}
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
        >
          <ChevronLeft size={18} />
        </button>
      </div>

      {/* Multi-Tenant Workspace Selector */}
      <div className="relative mb-5">
        <button
          onClick={() => setWorkspaceMenuOpen(!workspaceMenuOpen)}
          className="pos-store-select w-full text-left cursor-pointer hover:border-[var(--brand-blue)] transition"
          title="Switch Tenant Workspace"
        >
          <div className={`pos-store-avatar ${shop.logo ? 'has-logo' : ''}`}>
            {shop.logo ? <img src={shop.logo} alt={`${shop.name} logo`} /> : shop.name.slice(0, 1).toUpperCase()}
          </div>
          <span>
            <b>{shop.name}</b>
            <small>{shop.gstin ? `GSTIN ${shop.gstin}` : (resolvedShopState?.name || 'Tap to switch store')}</small>
          </span>
          <ChevronDown size={15} />
        </button>

        {workspaceMenuOpen && (
          <div className="absolute top-full left-0 right-0 z-30 mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
            <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Select Workspace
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

      <nav className="pos-nav" aria-label="Main">
        {navGroups.map(group => (
          <div key={group.label} className="pos-nav-group">
            <div className="pos-nav-label">{group.label}</div>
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
                  <span>{item.label}</span>
                  {badge > 0 && <i title={`${badge} bill${badge === 1 ? '' : 's'} waiting to sync`}>{badge}</i>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="pos-sidebar-bottom">
        <div className="pos-love">
          <ShieldCheck size={16} className="text-emerald-600 flex-shrink-0" />
          <div className="flex flex-col text-left">
            <span className="font-bold text-slate-800 text-[11px]">{vaultEncrypted ? 'Your data is encrypted' : 'Saved on this device'}</span>
            <span className="text-[9px] text-slate-500 font-normal">{vaultEncrypted ? 'AES-256 vault · only this device can read it' : 'Export a backup now and then'}</span>
          </div>
        </div>
        <div className={`pos-sidebar-note ${online ? '' : 'is-offline'}`}>
          <span className="pos-dot" />
          {!online
            ? `Offline · ${pendingCount} bill${pendingCount === 1 ? '' : 's'} waiting to sync`
            : pendingCount
              ? `${pendingCount} bill${pendingCount === 1 ? '' : 's'} syncing soon`
              : lastSyncedAt ? `All synced · ${new Date(lastSyncedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : 'All bills in sync'}
        </div>
        <div className="pos-support-links">
          <span>Need a hand? We’re here.</span>
          <a href="tel:+919600732162">Call OlaiBooks: +91 96007 32162</a>
          <a href="https://wa.me/919600732162" target="_blank" rel="noreferrer">Chat on WhatsApp</a>
        </div>
        <button
          className="pos-signout"
          onClick={() => { signOutPosSession(); router.replace('/login'); }}
        >
          <LogOut size={14} /> Sign out workspace
        </button>
      </div>
    </aside>
  );
}
