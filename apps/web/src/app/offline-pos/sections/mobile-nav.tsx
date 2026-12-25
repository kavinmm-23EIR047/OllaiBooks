import { Home, Menu, Package, Plus, Receipt, ReceiptText } from 'lucide-react';
import type { Pos } from '../use-offline-pos';
import { t, useLanguage } from '../language';

/** Phone bottom bar: the four screens used all day, everything else under More. */
export function MobileNav({ pos }: { pos: Pos }) {
  const { features, industry, tab, setTab, openOrderTab, navIdFor, setMobileMenu, setSidebarCollapsed, setShowTables } = pos;
  useLanguage();
  const current = navIdFor(tab);
  const items = [
    { id: 'dashboard', label: 'Home', icon: Home, show: true, go: () => setTab('dashboard') },
    { id: 'all-orders', label: 'Orders', icon: Receipt, show: features.orders || features.websiteOrders, go: () => openOrderTab('all-orders') },
    { id: 'billing', label: industry.key === 'software' ? 'Invoice' : 'New bill', icon: Plus, show: features.billing, go: () => { setShowTables(false); setTab('billing'); } },
    { id: 'products', label: industry.key === 'restaurant' ? 'Menu' : 'Products', icon: Package, show: features.products, go: () => setTab('products') },
    { id: 'sales-report', label: 'Reports', icon: ReceiptText, show: features.reports && !features.products, go: () => setTab('sales-report') },
  ].filter(item => item.show);
  return (
    <nav className="pos-bottom-nav" aria-label="Quick menu">
      {items.map(({ id, label, icon: Icon, go }) => (
        <button key={id} type="button" className={`${current === id ? 'active' : ''}${id === 'billing' ? ' main' : ''}`} aria-current={current === id ? 'page' : undefined} onClick={go}>
          <span><Icon size={20} /></span>{t(label)}
        </button>
      ))}
      <button type="button" onClick={() => { setSidebarCollapsed(false); setMobileMenu(true); }}><span><Menu size={20} /></span>{t('More')}</button>
    </nav>
  );
}
