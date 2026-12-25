import * as React from 'react';
import { Calendar, FileSpreadsheet, Globe, Keyboard, LayoutGrid, ShoppingCart } from 'lucide-react';
import { TablesBoard } from '../restaurant-tools';
import { money } from '../pos-shared';
import { BILLING_SHORTCUTS } from '../use-billing-keys';
import { useStable } from '../stable';
import type { Pos } from '../use-offline-pos';
import { BillingCart } from './billing-cart';
import { BillingCatalog } from './billing-catalog';
import { HeldBills } from './held-bills';
import { itemCount, t, useLanguage } from '../language';

/** Buttons beside the search box. */
function BillingTools({ tables, tablesOpen, running, deliveries, onTables, onCalendar, onDayEnd }: {
  tables: boolean; tablesOpen: boolean; running: number; deliveries: number;
  onTables: () => void; onCalendar: () => void; onDayEnd: () => void;
}) {
  useLanguage();
  const [keysOpen, setKeysOpen] = React.useState(false);
  return (
    <>
      {tables && (
        <button type="button" className={`bl-tool${tablesOpen ? ' active' : ''}`} onClick={onTables} title="Tables (F6)">
          <LayoutGrid size={16} /><span>{t('Tables')}</span>{running > 0 && <i>{running}</i>}
        </button>
      )}
      {deliveries > 0 && (
        <button type="button" className="bl-tool" onClick={onCalendar} title="Deliveries in the next 7 days">
          <Calendar size={16} /><span>{t('Deliveries')}</span><i>{deliveries}</i>
        </button>
      )}
      <button type="button" className="bl-tool desk" onClick={onDayEnd} title="Day-end report (F10)"><FileSpreadsheet size={16} /><span>{t('Day-end')}</span></button>
      <div className="bl-keys desk" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setKeysOpen(false); }}>
        <button type="button" className="bl-tool" aria-expanded={keysOpen} onClick={() => setKeysOpen(open => !open)} title="Keyboard shortcuts"><Keyboard size={16} /><span>{t('Keys')}</span></button>
        {keysOpen && (
          <div className="bl-keys-pop" role="note">
            {BILLING_SHORTCUTS.filter(item => item.key !== 'F6' || tables).map(item => (
              <div key={item.key}><span><kbd>{item.key}</kbd>{item.alt && <kbd>{item.alt}</kbd>}</span>{t(item.label)}</div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

/** New Bill screen (Appointments for salons): items on the left, the bill on the right. */
export function BillingSection({ pos }: { pos: Pos }) {
  const {
    shop, setShop, features, cart, tab, setTab, showTables, setShowTables, setDayEndOpen,
    setBillingWebsiteOrderId, billingWebsiteOrderNumber, setBillingWebsiteOrderNumber, setMobileCartOpen,
    total, setDashTab, upcomingDeliveryCount, runningTables, openTable,
  } = pos;
  const onTables = useStable(() => setShowTables(open => !open));
  const onCalendar = useStable(() => { setDashTab('reminders'); setTab('dashboard'); });
  const onDayEnd = useStable(() => setDayEndOpen(true));
  const tools = React.useMemo(
    () => <BillingTools tables={features.tables} tablesOpen={showTables} running={runningTables.length} deliveries={upcomingDeliveryCount} onTables={onTables} onCalendar={onCalendar} onDayEnd={onDayEnd} />,
    [features.tables, showTables, runningTables.length, upcomingDeliveryCount, onTables, onCalendar, onDayEnd],
  );
  useLanguage();
  if (tab !== 'billing') return null;
  return (
    <div className="bl">
      <div className="bl-left">
        {billingWebsiteOrderNumber && (
          <div className="bl-strip info">
            <Globe size={15} />
            <span>Billing website order <b>{billingWebsiteOrderNumber}</b>. Saving this bill marks it paid and delivered.</span>
            <button type="button" onClick={() => { setBillingWebsiteOrderId(null); setBillingWebsiteOrderNumber(null); }}>Unlink</button>
          </div>
        )}
        <HeldBills pos={pos} />
        <BillingCatalog
          pos={pos}
          actions={tools}
          board={features.tables && showTables ? (
            <div className="bl-board">
              <TablesBoard
                tableCount={shop.tableCount || 12}
                running={runningTables}
                money={money}
                onOpen={openTable}
                onTableCountChange={count => setShop(prev => ({ ...prev, tableCount: count }))}
              />
            </div>
          ) : undefined}
        />
      </div>

      <BillingCart pos={pos} />

      {/* Phone: the running total stays in reach; tap it to open the bill. */}
      {cart.length > 0 && (
        <button type="button" className="bl-open-cart" onClick={() => setMobileCartOpen(true)}>
          <ShoppingCart size={18} />
          <span>{itemCount(cart.length)}</span>
          <b>{money(total)}</b>
          <em>{t('View bill')}</em>
        </button>
      )}
    </div>
  );
}
