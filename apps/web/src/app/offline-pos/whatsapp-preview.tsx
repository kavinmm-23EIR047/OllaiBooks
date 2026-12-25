import { CheckCheck, FileText } from 'lucide-react';
import * as React from 'react';
import { drawWhatsAppCard, formatWhatsApp, type CardShop } from '@/lib/whatsapp-card';
import type { WhatsAppKind } from '@/lib/whatsapp-messages';

/** The message as the customer sees it in WhatsApp. */
export function WhatsAppPreview({ kind, text, vars, shop }: { kind: WhatsAppKind; text: string; vars: Record<string, string>; shop: CardShop }) {
  const [card, setCard] = React.useState<string | null>(null);
  const values = JSON.stringify(vars);
  React.useEffect(() => {
    let live = true;
    void drawWhatsAppCard(kind, JSON.parse(values), { name: shop.name, logo: shop.logo, brandColor: shop.brandColor }).then(url => { if (live) setCard(url); });
    return () => { live = false; };
  }, [kind, values, shop.name, shop.logo, shop.brandColor]);
  return (
    <div className="wa-chat">
      <div className="wa-bubble">
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn in the browser */}
        {kind !== 'bill' && card && <img src={card} alt="Card sent above the message" className="wa-card" />}
        {kind === 'bill' && <div className="wa-file"><FileText size={26} /><span><b>{vars.bill_no}.pdf</b><small>PDF</small></span></div>}
        <p className="wa-text">
          {text.split('\n').map((line, index) => (
            <React.Fragment key={index}>
              {index > 0 && '\n'}
              {formatWhatsApp(line).map((part, at) => part.style === 'bold' ? <b key={at}>{part.text}</b> : part.style === 'italic' ? <i key={at}>{part.text}</i> : part.text)}
            </React.Fragment>
          ))}
        </p>
        <span className="wa-time">10:30 am <CheckCheck size={14} /></span>
      </div>
    </div>
  );
}
