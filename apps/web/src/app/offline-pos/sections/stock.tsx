import { InventoryPanel } from '@/components/pos/inventory-panel';
import { money } from '../pos-shared';
import type { Pos } from '../use-offline-pos';

/** Stock screen. */
export function StockSection({ pos }: { pos: Pos }) {
  const {
    tab, inventory, notify, handleInventoryChange, features,
  } = pos;
  if (tab !== 'inventory') return null;
  return (
    <InventoryPanel inventory={inventory} money={money} onChange={handleInventoryChange} onNotify={notify} trackExpiry={features.batchExpiry} />
  );
}
