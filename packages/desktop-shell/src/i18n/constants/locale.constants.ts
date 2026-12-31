import type { Locale } from '../types/locale.type.ts';

export const LOCALE_STORAGE_KEY = 'dekui.locale';

/** The tag `Intl` and `toLocaleString` take for each language. */
export const LOCALE_TAGS: Readonly<Record<Locale, string>> = { th: 'th-TH', en: 'en-GB' };
