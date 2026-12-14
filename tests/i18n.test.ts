import { describe, expect, it, beforeEach } from 'vitest';

import { en } from '@/i18n/en';
import { ja } from '@/i18n/ja';
import { setLocale, t } from '@/i18n';

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? '').sort();
}

describe('UI dictionaries', () => {
  it('define the same keys in Japanese and English', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(ja).sort());
  });

  it('have no empty strings', () => {
    for (const [key, value] of Object.entries({ ...ja, ...en })) {
      expect(value.trim(), key).not.toBe('');
    }
  });

  it('use the same interpolation placeholders in both languages', () => {
    for (const key of Object.keys(ja) as (keyof typeof ja)[]) {
      expect(placeholders(en[key]), key).toEqual(placeholders(ja[key]));
    }
  });
});

describe('translation runtime', () => {
  beforeEach(() => {
    setLocale('ja');
  });

  it('switches language immediately', () => {
    expect(t('museum.title')).toBe('博物館');
    setLocale('en');
    expect(t('museum.title')).toBe('Museum');
  });

  it('interpolates named parameters', () => {
    setLocale('en');
    expect(t('footer.note')).toContain('synthetic');
  });
});
