/**
 * Two languages, Thai and English. The language is fixed while the page is open: changing it
 * reloads, so words may be read once, in constants and module manifests.
 */
export type Locale = 'th' | 'en';

/** A bilingual field as the API sends it: always both keys, null for a side never written. */
export interface LocalizedText {
    th: string | null;
    en: string | null;
}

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

export type Values = Record<string, string | number>;

/** `{name}` in a text stands for that value. */
const filled = (text: string, values: Values = {}): string =>
    text.replace(/\{(\w+)\}/g, (all, name: string) => String(values[name] ?? all));

export type Translate<Key extends string> = (key: Key, values?: Values) => string;

/**
 * The words of one part of the screen. The English text is the key, so the code reads as it
 * shows, and a text without its Thai does not compile.
 */
export function createTranslator<Key extends string>(
    thai: Record<Key, string>,
    lang: Locale = locale,
): Translate<Key> {
    return (key, values) => filled(lang === 'th' ? thai[key] : key, values);
}

/** The chosen language, or the other one when that side is empty. */
export function localized(value: LocalizedText | null | undefined, lang: Locale = locale): string {
    const other = lang === 'th' ? 'en' : 'th';
    return value?.[lang] ?? value?.[other] ?? '';
}
