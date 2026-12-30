import type { ILocalizedText } from './interfaces/localized-text.interface.ts';
import type { Locale } from './types/locale.type.ts';
import type { Translate } from './types/translate.type.ts';
import type { Values } from './types/values.type.ts';

const STORAGE_KEY = 'dekui.locale';

function initial(): Locale {
    // Tests run without a browser, in English.
    if (typeof window === 'undefined') return 'en';
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'th' || saved === 'en') return saved;
    return window.navigator.language.startsWith('th') ? 'th' : 'en';
}

export const locale: Locale = initial();

export function changeLocale(next: Locale): void {
    if (next === locale) return;
    window.localStorage.setItem(STORAGE_KEY, next);
    window.location.reload();
}

/** `{name}` in a text stands for that value. */
const filled = (text: string, values: Values = {}): string =>
    text.replace(/\{(\w+)\}/g, (all, name: string) => String(values[name] ?? all));

/**
 * The words of one part of the screen. The English text is the key, so the code reads as it
 * shows, and a text without its Thai does not compile.
 */
/** The tag `Intl` and `toLocaleString` take for each language. */
export const LOCALE_TAGS: Record<Locale, string> = { th: 'th-TH', en: 'en-GB' };

export function createTranslator<Key extends string>(
    thai: Record<Key, string>,
    lang: Locale = locale,
): Translate<Key> {
    return (key, values) => filled(lang === 'th' ? thai[key] : key, values);
}

/** The chosen language, or the other one when that side is empty. */
export function localized(value: ILocalizedText | null | undefined, lang: Locale = locale): string {
    const other = lang === 'th' ? 'en' : 'th';
    return value?.[lang] ?? value?.[other] ?? '';
}
