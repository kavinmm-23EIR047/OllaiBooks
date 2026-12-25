import * as React from 'react';
import { Check, Languages } from 'lucide-react';
import { LANGUAGES, setLanguage, t, useLanguage } from '../language';

/** Language button in the top bar. */
export function LanguageMenu() {
  const language = useLanguage();
  const [open, setOpen] = React.useState(false);
  const button = React.useRef<HTMLButtonElement>(null);
  const chosen = LANGUAGES.find(item => item.id === language)!;
  return (
    <div
      className="tb-lang"
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}
      onKeyDown={event => { if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); button.current?.focus(); } }}
    >
      <button ref={button} type="button" className="tb-btn" aria-expanded={open} aria-label={`Language: ${chosen.name}`} title={t('Language')} onClick={() => setOpen(value => !value)}>
        <Languages size={16} /><span>{chosen.name}</span>
      </button>
      {open && (
        <ul>
          {LANGUAGES.map(item => (
            <li key={item.id}>
              <button type="button" lang={item.id} aria-pressed={item.id === language} onClick={() => { setLanguage(item.id); setOpen(false); }}>
                <b>{item.name}</b>{'english' in item && <small>{item.english}</small>}{item.id === language && <Check size={16} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
