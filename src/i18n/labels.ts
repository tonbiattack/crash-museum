import { currentLocale } from '.';
import type { LocalizedText } from '@/engine/types';

/** Resolve a case's bilingual text for the current UI language. */
export function localized(text: LocalizedText): string {
  return text[currentLocale.value];
}
