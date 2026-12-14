import { computed, readonly, ref } from 'vue';

import { en } from './en';
import { ja } from './ja';

export type Locale = 'ja' | 'en';
export type UiKey = keyof typeof ja;

const dictionaries: Record<Locale, Record<UiKey, string>> = { ja, en };
const STORAGE_KEY = 'crash-museum.locale.v1';

export const LOCALES: readonly Locale[] = ['ja', 'en'];

function readStoredLocale(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function detectLocale(): Locale {
  if (typeof window === 'undefined') return 'ja';
  const stored = readStoredLocale();
  if (stored === 'ja' || stored === 'en') return stored;
  // The museum is written in Japanese first and translated to English. The
  // browser language is not used for the initial guess, so that a shared or
  // English-configured device still opens on the primary language. Visitors
  // switch with the header control and the choice is remembered.
  return 'ja';
}

const locale = ref<Locale>(detectLocale());

function applyDocumentLocale(next: Locale): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = next;
}

applyDocumentLocale(locale.value);

export const currentLocale = readonly(locale);

/** Reactive translation. Reads `locale` so Vue re-renders on language change. */
export function t(key: UiKey, params?: Record<string, string | number>): string {
  const template = dictionaries[locale.value][key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

export function setLocale(next: Locale): void {
  locale.value = next;
  applyDocumentLocale(next);
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Storage can be unavailable (private mode, quota). The UI language still
    // changes for this tab.
  }
}

export function toggleLocale(): void {
  setLocale(locale.value === 'ja' ? 'en' : 'ja');
}

export function formatNumber(value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat(locale.value === 'ja' ? 'ja-JP' : 'en-US', {
    maximumFractionDigits,
  }).format(value);
}

export function formatPercent(value: number, maximumFractionDigits = 1): string {
  return new Intl.NumberFormat(locale.value === 'ja' ? 'ja-JP' : 'en-US', {
    style: 'percent',
    maximumFractionDigits,
  }).format(value / 100);
}

/** Test helper: the dictionaries, so key parity can be asserted. */
export const dictionariesForTest = readonly(computed(() => dictionaries));
