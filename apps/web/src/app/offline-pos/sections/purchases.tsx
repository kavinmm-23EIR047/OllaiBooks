import { PurchasesPanel } from '@/components/pos/purchases-panel';
import { money } from '../pos-shared';
import type { Pos } from '../use-offline-pos';

/** Purchases screen: supplier bills. */
export function PurchasesSection({ pos }: { pos: Pos }) {
  const {
    tab, purchases, inventory, notify, industry, features, handleSavePurchase, handleDeletePurchase,
  } = pos;
  if (tab !== 'purchases') return null;
  return (
    <PurchasesPanel
      purchases={purchases}
      products={inventory.map(i => ({ id: i.id, name: i.name, stockUnit: i.unit, purchasePrice: i.lastRate }))}
      money={money}
      trackStock={features.inventory}
      softwareCompany={industry.key === 'software'}
      onSavePurchase={handleSavePurchase}
      onDeletePurchase={handleDeletePurchase}
      onNotify={notify}
    />
  );
}
