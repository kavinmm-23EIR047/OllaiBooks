import { IntegrationsPanel } from '@/components/pos/integrations-panel';
import type { Pos } from '../use-offline-pos';

/** Integrations screen. */
export function IntegrationsSection({ pos }: { pos: Pos }) {
  const {
    shop, websiteOrders, tab, online, notify, websiteOrdersSavedAt, refreshWebsiteOrders,
  } = pos;
  if (tab !== 'integrations') return null;
  return (
    <IntegrationsPanel
      online={online}
      shopName={shop.name}
      websiteOrderCount={websiteOrders.length}
      websiteOrdersSavedAt={websiteOrdersSavedAt}
      onRefreshOrders={refreshWebsiteOrders}
      onNotify={notify}
    />
  );
}
