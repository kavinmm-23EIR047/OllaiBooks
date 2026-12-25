import * as React from 'react';
import { businessAnswer, businessCommand, type AiAction, type AiProduct } from '@/lib/ai-business';
import { savedBillsAnswer } from '@/lib/ai-bill-answer';
import { adjustInventoryStock } from '@/lib/inventory';
import { localDate } from '@/lib/software-business';
import { makeId, money } from './pos-shared';
import type { Pos } from './use-offline-pos';

/** Connects the AI assistant to the shop: exact answers from saved records, and actions the user confirms. */
export function useAiBusiness(pos: Pos, closeChat: () => void) {
  // An action can be confirmed after more changes, so it always reads the latest state.
  const latest = React.useRef(pos);
  latest.current = pos;

  const answer = (question: string): string | null => {
    const now = latest.current;
    return savedBillsAnswer(question, now.sales || []) ?? businessAnswer(question, { ...now, sales: now.reportSales }, localDate(new Date()), now.features);
  };

  const run = async (action: AiAction): Promise<string> => {
    const now = latest.current;
    if (action.type === 'expense') {
      now.bookActions.saveExpense({ date: action.date, category: action.category, amount: action.amount, method: action.method, ...(action.note ? { note: action.note } : {}) });
      return `Saved. ${action.category} ${money(action.amount)} is in Profit & Audit → Expenses.`;
    }
    if (action.type === 'salary') {
      await now.saveSalaryPayment({ staffId: action.staff.id, employeeName: action.staff.name, role: action.staff.role, amount: action.amount, ...(action.advance ? { kind: 'advance' as const } : {}), paymentDate: action.date, paymentMethod: action.method, salaryMonth: action.date.slice(0, 7) });
      return `Saved. ${action.staff.name} was paid ${money(action.amount)}.`;
    }
    if (action.type === 'attendance') {
      now.bookActions.markDay(action.staff.map(item => item.id), action.date, action.mark);
      return 'Attendance saved.';
    }
    if (action.type === 'stock') {
      const item = now.inventory.find(entry => entry.id === action.item.id);
      if (!item) return 'That stock item was removed. Nothing was changed.';
      if (action.direction === 'OUT' && action.quantity > item.stock) return `Only ${item.stock} ${item.unit} of ${item.name} is left. Nothing was changed.`;
      const reason = action.waste ? 'Wastage (AI assistant)' : action.direction === 'OUT' ? 'Used (AI assistant)' : 'Stock added (AI assistant)';
      now.handleInventoryChange(adjustInventoryStock(now.inventory, item.id, action.direction, action.quantity, reason, { waste: action.waste }), `${reason}: ${item.name} ${action.quantity} ${item.unit}`);
      const left = Math.round((item.stock + (action.direction === 'IN' ? action.quantity : -action.quantity)) * 1000) / 1000;
      return `Saved. ${item.name} in stock: ${left} ${item.unit}.`;
    }
    if (now.cart.length) return 'A bill is already open. Save it or put it on hold, then ask again.';
    const products = new Map(now.products.map(product => [product.id, product]));
    now.setCart(action.lines.map(line => {
      const product = products.get(line.productId);
      return {
        productId: line.productId, name: line.name, quantity: line.quantity, price: line.price, hsn: product?.hsn, unit: product?.stockUnit || 'pcs',
        ...(line.variant ? { lineId: makeId(), variant: line.variant } : product?.weight ? { weight: product.weight, variant: product.weight } : {}),
      };
    }));
    if (action.customer) now.setCustomer(action.customer);
    if (action.phone) now.setPhone(action.phone);
    now.setTab('billing');
    closeChat();
    return 'The bill is open in New Bill. Check it and complete the payment.';
  };

  const command = (text: string) => {
    const now = latest.current;
    const found = businessCommand(text, now, now.products as AiProduct[], localDate(new Date()), now.features);
    if (!found) return null;
    const { action } = found;
    return { text: found.reply, ...(action ? { apply: () => run(action), applyLabel: action.type === 'bill' ? 'Open bill' : 'Save' } : {}) };
  };

  return { answer, command };
}
