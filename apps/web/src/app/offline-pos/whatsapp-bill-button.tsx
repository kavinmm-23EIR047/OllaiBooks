import { MessageCircle } from 'lucide-react';
import type { PrintableSale } from '@/lib/print-documents';
import type { Pos } from './use-offline-pos';

/** Sends the bill from the shop's own connected number. Shown only while WhatsApp is connected. */
export function WhatsAppBillButton({ pos, sale }: { pos: Pos; sale: PrintableSale }) {
  const { connection, sending, sendBill } = pos.whatsapp;
  if (connection.state !== 'connected') return null;
  return (
    <button
      type="button"
      disabled={Boolean(sending) || !pos.online}
      onClick={() => void sendBill(sale)}
      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-700 bg-emerald-700 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60"
    >
      <MessageCircle size={14} /> {sending === sale.id ? 'Sending…' : 'Send on WhatsApp'}
    </button>
  );
}
