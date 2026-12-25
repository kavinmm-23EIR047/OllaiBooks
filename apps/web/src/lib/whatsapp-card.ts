import type { WhatsAppKind } from './whatsapp-messages';

/** 1.91:1, the header size WhatsApp shows without cropping. */
const W = 1200;
const H = 628;
const PAD = 72;

export interface CardShop { name: string; logo?: string; brandColor?: string }
export interface CardText { label: string; caption: string; headline: string; rows: Array<[string, string]>; footer: string }

/** What each card says. Everything comes from the bill's own values. */
export function cardText(kind: WhatsAppKind, vars: Record<string, string>): CardText {
  const rows = (list: Array<[string, string | undefined]>) => list.filter((row): row is [string, string] => Boolean(row[1]?.trim()));
  if (kind === 'bill') {
    return {
      label: 'Bill', caption: 'Total', headline: vars.total || '',
      rows: rows([['Bill no.', vars.bill_no], ['Date', vars.date], vars.balance ? ['Balance', vars.balance] : ['Status', 'Paid in full']]),
      footer: 'Thank you for your business',
    };
  }
  if (kind === 'renewal_reminder') {
    return {
      label: 'Renewal', caption: 'Renewal amount', headline: vars.amount || '',
      rows: rows([['Plan', vars.plan], ['Renews on', vars.due_date]]),
      footer: vars.upi ? `Pay by UPI: ${vars.upi}` : 'Thank you for staying with us',
    };
  }
  if (kind === 'offer') {
    return { label: 'Offer', caption: 'Special offer', headline: vars.offer || '', rows: rows([['Valid until', vars.valid_until]]), footer: vars.details || 'We look forward to seeing you' };
  }
  if (kind === 'review') return { label: 'Your feedback', caption: 'Thank you for choosing us', headline: 'How did we do?', rows: [], footer: 'It takes less than a minute' };
  if (kind === 'winback') return { label: 'Hello again', caption: 'It has been a while', headline: 'We would love to see you again', rows: rows([['Offer for you', vars.offer]]), footer: 'Reply to this message any time' };
  if (kind === 'enquiry') return { label: 'Your enquiry', caption: 'Thank you for your interest', headline: vars.interest || 'Can we help you choose?', rows: rows([['Offer for you', vars.offer]]), footer: 'Reply to this message any time' };
  return {
    label: 'Payment reminder', caption: 'Amount due', headline: vars.amount || '',
    rows: rows([['Bill no.', vars.bill_no], ['Due date', vars.due_date]]),
    footer: vars.upi ? `Pay by UPI: ${vars.upi}` : 'Thank you for your business',
  };
}

const hex = (value: string | undefined) => (/^#[0-9a-f]{6}$/i.test(value || '') ? value! : '#0066ff');

/** Dark or white text, whichever is easier to read on the shop's colour. */
export function inkOn(color: string): string {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex(color).slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? '#0f172a' : '#ffffff';
}

function loadLogo(src: string | undefined): Promise<HTMLImageElement | null> {
  // Only pictures stored in the shop details: one from another site would lock the canvas.
  if (!src?.startsWith('data:image/')) return Promise.resolve(null);
  return new Promise(resolve => {
    const image = new Image();
    const timer = window.setTimeout(() => resolve(null), 4000);
    image.onload = () => { window.clearTimeout(timer); resolve(image.naturalWidth ? image : null); };
    image.onerror = () => { window.clearTimeout(timer); resolve(null); };
    image.src = src;
  });
}

/** One line when it fits at full size, otherwise two at the smaller size. The rest is shortened when drawn. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, font: (size: number) => string, small: number): string[] {
  ctx.font = font(96);
  if (ctx.measureText(text).width <= width || !/\s/.test(text) || /^₹/.test(text)) return [text];
  ctx.font = font(small);
  const words = text.split(/\s+/);
  let first = words.shift() || '';
  while (words.length && ctx.measureText(`${first} ${words[0]}`).width <= width) first += ` ${words.shift()}`;
  return words.length ? [first, words.join(' ')] : [first, ''];
}

/** Draws the card. Returns a PNG data URL, or null when this browser cannot (the message then goes as text). */
export async function drawWhatsAppCard(kind: WhatsAppKind, vars: Record<string, string>, shop: CardShop): Promise<string | null> {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const card = cardText(kind, vars);
    const brand = hex(shop.brandColor);
    const ink = inkOn(brand);
    const family = getComputedStyle(document.body).fontFamily || 'sans-serif';
    await document.fonts?.ready;
    const logo = await loadLogo(shop.logo);

    /** Shrinks, then shortens, so long names never run off the card. */
    const write = (text: string, x: number, y: number, size: number, weight: number, color: string, width: number, align: CanvasTextAlign = 'left', smallest = size * 0.78) => {
      let fit = size;
      const set = () => { ctx.font = `${weight} ${fit}px ${family}`; };
      set();
      while (ctx.measureText(text).width > width && fit > smallest) { fit -= 2; set(); }
      let shown = text;
      while (ctx.measureText(shown).width > width && shown.length > 1) shown = `${Array.from(shown.replace(/…$/, '')).slice(0, -1).join('').trimEnd()}…`;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(shown, x, y);
      return ctx.measureText(shown).width;
    };

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Shop bar
    ctx.fillStyle = brand;
    ctx.fillRect(0, 0, W, 148);
    let left = PAD;
    if (logo) {
      const box = 92;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(PAD, 28, box, box, 18);
      ctx.fill();
      const scale = Math.min((box - 14) / logo.naturalWidth, (box - 14) / logo.naturalHeight);
      const [w, h] = [logo.naturalWidth * scale, logo.naturalHeight * scale];
      ctx.drawImage(logo, PAD + (box - w) / 2, 28 + (box - h) / 2, w, h);
      left += box + 26;
    }
    ctx.font = `600 34px ${family}`;
    const labelWidth = ctx.measureText(card.label).width;
    write(card.label, W - PAD, 86, 34, 600, ink, 400, 'right');
    write(shop.name, left, 88, 42, 700, ink, W - PAD - labelWidth - 40 - left);

    // Amount
    write(card.caption, PAD, 218, 34, 500, '#64748b', W - PAD * 2);
    // An amount stays on one line; words may take two.
    const lines = wrap(ctx, card.headline, W - PAD * 2, size => `800 ${size}px ${family}`, card.rows.length ? 56 : 76);
    if (lines.length > 1) lines.forEach((line, index) => write(line, PAD, (card.rows.length ? 284 : 316) + index * (card.rows.length ? 62 : 88), card.rows.length ? 56 : 76, 800, '#0f172a', W - PAD * 2));
    else write(card.headline, PAD, card.rows.length ? 318 : 350, 96, 800, '#0f172a', W - PAD * 2);

    // Details, side by side
    // With two details the first gets more room: plan names can be long.
    const wide = W - PAD * 2;
    const widths = card.rows.length === 3 ? [wide / 3, wide / 3, wide / 3] : card.rows.length === 1 ? [wide] : [wide * 0.64, wide * 0.36];
    ctx.fillStyle = '#e2e8f0';
    if (card.rows.length) ctx.fillRect(PAD, 366, W - PAD * 2, 2);
    card.rows.forEach(([name, value], index) => {
      const x = PAD + widths.slice(0, index).reduce((sum, width) => sum + width, 0);
      write(name, x, 420, 32, 500, '#64748b', widths[index] - 28);
      write(value, x, 474, 42, 700, '#0f172a', widths[index] - 28);
    });

    // Footer
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, H - 104, W, 104);
    write(card.footer, PAD, H - 40, 35, 600, '#334155', W - PAD * 2);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

/** WhatsApp's own *bold* and _italic_, split for the preview. */
export function formatWhatsApp(line: string): Array<{ text: string; style?: 'bold' | 'italic' }> {
  const parts: Array<{ text: string; style?: 'bold' | 'italic' }> = [];
  const pattern = /(^|[\s(])([*_])(\S|\S.*?\S)\2(?=$|[\s).,!?:])/g;
  let from = 0;
  for (let match = pattern.exec(line); match; match = pattern.exec(line)) {
    const start = match.index + match[1].length;
    if (start > from) parts.push({ text: line.slice(from, start) });
    parts.push({ text: match[3], style: match[2] === '*' ? 'bold' : 'italic' });
    from = start + match[3].length + 2;
  }
  if (from < line.length) parts.push({ text: line.slice(from) });
  return parts;
}
