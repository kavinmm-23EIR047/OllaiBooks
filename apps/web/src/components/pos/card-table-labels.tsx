'use client';

import * as React from 'react';

/**
 * Tables marked `pos-card-table` turn into cards on phones and portrait tablets
 * (see offline-pos.css). Each card row shows "Column: value", so every cell needs
 * its column name. This copies the <th> text onto each cell as data-label,
 * keeping it current as rows are added, removed or re-rendered.
 */
function headerLabels(table: HTMLTableElement): string[] {
  const labels: string[] = [];
  const headRow = table.tHead?.rows[table.tHead.rows.length - 1];
  if (!headRow) return labels;
  for (const th of Array.from(headRow.cells)) {
    const text = (th.textContent || '').replace(/\s+/g, ' ').trim();
    for (let i = 0; i < (th.colSpan || 1); i += 1) labels.push(i === 0 ? text : '');
  }
  return labels;
}

function labelTable(table: HTMLTableElement) {
  const labels = headerLabels(table);
  const rows = [...Array.from(table.tBodies).flatMap((b) => Array.from(b.rows)), ...(table.tFoot ? Array.from(table.tFoot.rows) : [])];
  for (const row of rows) {
    let col = 0;
    for (const cell of Array.from(row.cells)) {
      const span = cell.colSpan || 1;
      const label = span === 1 ? labels[col] || '' : '';
      if (cell.getAttribute('data-label') !== label) cell.setAttribute('data-label', label);
      col += span;
    }
  }
}

export function CardTableLabels() {
  React.useEffect(() => {
    let frame = 0;
    const run = () => {
      frame = 0;
      document.querySelectorAll<HTMLTableElement>('table.pos-card-table').forEach(labelTable);
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(run); };
    run();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
