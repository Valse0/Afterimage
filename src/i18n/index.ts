import type { Locale } from '../core/types.ts';
import { TRANSLATIONS } from './translations.ts';

const STORAGE_KEY = 'afterimage.locale';

let currentLocale: Locale = detectInitialLocale();
const listeners = new Set<(loc: Locale) => void>();

function detectInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as Locale | null;
    if (saved && saved in TRANSLATIONS) return saved;
  } catch {
    // Ignore storage errors (e.g. headless environments)
  }
  if (typeof navigator !== 'undefined') {
    const lang = (navigator.language || '').toLowerCase();
    if (lang.startsWith('tr')) return 'tr';
    if (lang.startsWith('es')) return 'es-419';
    if (lang.startsWith('en')) return 'en';
  }
  return 'tr';
}

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(locale: Locale): void {
  if (!(locale in TRANSLATIONS)) return;
  currentLocale = locale;
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Ignore
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
  }
  for (const fn of listeners) fn(locale);
}

export function onLocaleChange(fn: (loc: Locale) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function t(key: string, params?: Record<string, string | number>): string {
  const dict = TRANSLATIONS[currentLocale];
  const raw = dict[key] ?? TRANSLATIONS.en[key] ?? key;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, k) =>
    params[k] !== undefined ? String(params[k]) : `{${k}}`
  );
}
