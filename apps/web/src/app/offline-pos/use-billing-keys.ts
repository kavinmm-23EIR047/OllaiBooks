import * as React from 'react';

/** key, second way to press it (many laptops use F1–F12 for sound and brightness), what it does. */
export const BILLING_SHORTCUTS: Array<{ key: string; alt?: string; label: string }> = [
  { key: 'F1', alt: '/', label: 'Search items' },
  { key: 'F2', alt: 'Alt+N', label: 'New bill' },
  { key: 'F3', alt: 'Alt+H', label: 'Hold bill' },
  { key: 'F4', alt: 'Alt+K', label: 'Kitchen ticket (KOT) & hold' },
  { key: 'F6', alt: 'Alt+T', label: 'Tables' },
  { key: 'F7', alt: 'Alt+S', label: 'Save & print' },
  { key: 'F8', alt: 'Alt+X', label: 'Split payment' },
  { key: 'F9', alt: 'Alt+P', label: 'Payment' },
  { key: 'F10', alt: 'Alt+R', label: 'Day-end report' },
  { key: 'Enter', label: 'Add the highlighted item. With an empty search: payment, then save' },
  { key: '+  −', label: 'Change quantity of the last item (search empty)' },
  { key: '5*tea', label: 'Add 5 of an item' },
  { key: 'Esc', label: 'Close a popup or clear the search' },
];

const ALT_KEYS: Record<string, string> = {
  KeyN: 'F2', KeyH: 'F3', KeyK: 'F4', KeyT: 'F6', KeyS: 'F7', KeyX: 'F8', KeyP: 'F9', KeyR: 'F10',
};

export type BillingKey = 'F1' | 'F2' | 'F3' | 'F4' | 'F6' | 'F7' | 'F8' | 'F9' | 'F10';

/** Puts the cursor back in the item search, ready for the next item or barcode. Phones are skipped (the keyboard would pop up). */
export function focusBillSearch() {
  if (window.matchMedia('(pointer: coarse)').matches) return;
  window.setTimeout(() => { if (!topDialog()) document.querySelector<HTMLInputElement>('[data-bill-search]')?.focus(); }, 0);
}

function topDialog(): HTMLElement | null {
  const open = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"], .pos-rt-backdrop'))
    .filter(el => el.getClientRects().length > 0);
  return open[open.length - 1] ?? null;
}

const isTyping = (el: Element | null) => el instanceof HTMLElement
  && (el.isContentEditable || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement
    || (el instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'submit', 'file', 'range', 'color'].includes(el.type)));

/**
 * Billing shortcuts. They keep working while the payment popup is open (F9 again
 * saves the bill) and after a bill is saved (F2 starts the next one).
 */
export function useBillingKeys(handlers: Partial<Record<BillingKey, () => void>>, options: { enabled: boolean; billing: boolean }) {
  const latest = React.useRef({ handlers, billing: options.billing });
  latest.current = { handlers, billing: options.billing };
  React.useEffect(() => {
    if (!options.enabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      const { handlers: run, billing } = latest.current;
      const key = event.ctrlKey && event.key === 'Enter' ? 'F9'
        : event.altKey && !event.ctrlKey && !event.metaKey && ALT_KEYS[event.code] ? ALT_KEYS[event.code]
        : event.key;
      const dialog = topDialog();
      const name = dialog?.dataset.posDialog;
      const click = (selector: string) => dialog?.querySelector<HTMLButtonElement>(selector)?.click();

      if (key in run || /^F([1-46-9]|10)$/.test(key)) {
        if (event.shiftKey || (event.ctrlKey && event.key !== 'Enter')) return;
        // Stops the browser's own F1 help, F3 find, F6 address bar and F10 menu.
        event.preventDefault();
        if (event.repeat) return;
        if (name === 'checkout') {
          if (key === 'F9' || key === 'F7') click('[data-bill-confirm]');
          else if (key === 'F8') run.F8?.();
          return;
        }
        if (name === 'bill-done') {
          if (key === 'F2') click('[data-next-bill]');
          else if (key === 'F7') click('[data-print-bill]');
          return;
        }
        if (!dialog) run[key as BillingKey]?.();
        return;
      }

      if (event.key === 'Escape' && dialog && !event.defaultPrevented) {
        // A half-filled form is never thrown away by one key.
        if (!dialog.querySelector('form')) click('[aria-label^="Close"]');
        return;
      }

      // Type or scan anywhere on the billing screen: it goes to the item search.
      if (!billing || dialog || event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1 || event.key === ' ') return;
      if (isTyping(document.activeElement)) return;
      const search = document.querySelector<HTMLInputElement>('[data-bill-search]');
      if (!search || !search.getClientRects().length) return;
      if (event.key === '/') event.preventDefault();
      search.focus();
    };
    // Capture: runs before any screen can swallow the key.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [options.enabled]);
}
