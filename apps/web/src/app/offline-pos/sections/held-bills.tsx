import * as React from 'react';
import { PauseCircle, Printer, X } from 'lucide-react';
import { printKitchenOrderTicket } from '@/lib/print-documents';
import { money, type HeldOrder } from '../pos-shared';
import type { Pos } from '../use-offline-pos';
import { itemCount, t, useLanguage } from '../language';

/** More than this and the last tile becomes “+5 more”. Fewer on a phone, so the items stay in sight. */
const most = () => (window.innerWidth < 760 ? 4 : 12);

/** Bills on hold, in number order (1, 2, 3…). They wrap in even columns, so nothing has to be scrolled sideways. */
export function HeldBills({ pos }: { pos: Pos }) {
  const { heldOrders, resumeHeldOrder, discardHeldOrder, features, paperWidth, shop } = pos;
  const [all, setAll] = React.useState(false);
  useLanguage();
  if (!heldOrders.length) return null;
  const many = heldOrders.length > most();
  const shown = many && !all ? heldOrders.slice(0, most() - 1) : heldOrders;
  const printKot = (held: HeldOrder) => {
    try {
      printKitchenOrderTicket({ orderNumber: held.label, orderDate: held.createdAt, customer: { name: held.customer || 'Walk-in' }, orderType: held.orderType, tableNumber: held.tableNumber, items: held.items, note: held.note }, { paperWidth, shopName: shop.name });
    } catch (error) {
      pos.setToast(error instanceof Error ? error.message : 'Allow pop-ups to print the kitchen ticket.');
    }
  };
  return (
    <section className={`bl-held${many && all ? ' all' : ''}`} aria-label="Bills on hold">
      <header><PauseCircle size={14} /> {t('On hold ({n})', { n: heldOrders.length })}</header>
      <ul>
        {shown.map(held => {
          const name = held.tableNumber ? t('Table {n}', { n: held.tableNumber }) : held.customer || itemCount(held.items.length);
          return (
            <li key={held.id}>
              <button type="button" className="open" title={`Continue bill ${held.no}: ${name}`} onClick={() => resumeHeldOrder(held.id)}>
                <i>{held.no}</i>
                <span><small>{name}</small><b>{money(held.items.reduce((sum, item) => sum + item.price * item.quantity, 0))}</b></span>
              </button>
              {features.kot && <button type="button" className="icon" aria-label={`Print kitchen ticket for held bill ${held.no}`} title="Print KOT" onClick={() => printKot(held)}><Printer size={14} /></button>}
              <button
                type="button" className="icon" aria-label={`Delete held bill ${held.no}`} title="Delete this held bill"
                onClick={() => discardHeldOrder(held.id)}
              ><X size={14} /></button>
            </li>
          );
        })}
        {many && <li className="more"><button type="button" aria-expanded={all} onClick={() => setAll(open => !open)}>{all ? t('Show less') : t('+{n} more', { n: heldOrders.length - shown.length })}</button></li>}
      </ul>
    </section>
  );
}
