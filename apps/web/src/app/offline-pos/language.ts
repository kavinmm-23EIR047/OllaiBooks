import * as React from 'react';
import { WORDS } from './language-words';

/** Order after English = order of the words in language-words.ts. */
export const LANGUAGES = [
  { id: 'en', name: 'English', short: 'EN' },
  { id: 'ta', name: 'தமிழ்', short: 'த', english: 'Tamil' },
  { id: 'hi', name: 'हिन्दी', short: 'हि', english: 'Hindi' },
  { id: 'te', name: 'తెలుగు', short: 'తె', english: 'Telugu' },
  { id: 'kn', name: 'ಕನ್ನಡ', short: 'ಕ', english: 'Kannada' },
  { id: 'ml', name: 'മലയാളം', short: 'മ', english: 'Malayalam' },
] as const;
export type LanguageId = (typeof LANGUAGES)[number]['id'];

const KEY = 'olaibooks_language';
const listeners = new Set<() => void>();
let current: LanguageId | null = null;
let words = new Map<string, string>();

function load(id: LanguageId) {
  current = id;
  const column = LANGUAGES.findIndex(language => language.id === id) - 1;
  words = new Map(column < 0 ? [] : Object.entries(WORDS).map(([english, all]) => [english, all.split('|')[column]]));
}

export function getLanguage(): LanguageId {
  if (current === null) {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch { /* storage blocked: English */ }
    load(LANGUAGES.find(language => language.id === saved)?.id ?? 'en');
  }
  return current as LanguageId;
}

/** Kept on this device only, so each counter can use its own language. */
export function setLanguage(id: LanguageId) {
  load(id);
  try { localStorage.setItem(KEY, id); } catch { /* still works until the page closes */ }
  listeners.forEach(tell => tell());
}

/** Text in the chosen language; English when there is no translation. For messages and other code outside a component. */
export function t(english: string, values?: Record<string, string | number>): string {
  getLanguage();
  const text = words.get(english) || english;
  return values ? text.replace(/\{(\w+)\}/g, (all, name) => (name in values ? String(values[name]) : all)) : text;
}

/** "1 item" / "4 items". */
export const itemCount = (n: number) => (n === 1 ? t('1 item') : t('{n} items', { n }));

const subscribe = (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };

/** The chosen language. A component that calls this is drawn again when the language changes. */
export function useLanguage(): LanguageId {
  return React.useSyncExternalStore(subscribe, getLanguage, () => 'en' as const);
}
