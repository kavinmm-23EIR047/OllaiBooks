'use client';

import * as React from 'react';
import type { LucideIcon } from 'lucide-react';

export interface PageTab<T extends string> {
  id: T;
  label: string;
  icon?: LucideIcon;
  /** Small badge after the label (e.g. a count). Hidden when 0/undefined. */
  badge?: number | string;
  /** Show the badge in amber to flag something needing attention. */
  warn?: boolean;
}

/**
 * Sticky tab bar shown at the top of a page so long pages are split into
 * sections instead of one long vertical scroll. Scrolls sideways on phones.
 */
export function PageTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
}: {
  tabs: ReadonlyArray<PageTab<T>>;
  value: T;
  onChange: (id: T) => void;
  ariaLabel: string;
}) {
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    const index = tabs.findIndex((tab) => tab.id === value);
    const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    if (!next) return;
    event.preventDefault();
    onChange(next.id);
    const button = event.currentTarget.querySelector<HTMLButtonElement>(`[data-tab="${next.id}"]`);
    button?.focus();
  };

  return (
    <div className="pos-page-tabs" role="tablist" aria-label={ariaLabel} onKeyDown={onKeyDown}>
      {tabs.map(({ id, label, icon: Icon, badge, warn }) => {
        const active = id === value;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            data-tab={id}
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            className={`pos-page-tab${active ? ' active' : ''}`}
            onClick={() => onChange(id)}
          >
            {Icon && <Icon size={15} aria-hidden />}
            <span>{label}</span>
            {badge !== undefined && badge !== 0 && badge !== '' && (
              <em className={warn ? 'warn' : undefined}>{badge}</em>
            )}
          </button>
        );
      })}
    </div>
  );
}
