import { locale, LOCALE_TAGS } from '../i18n/i18n.util.ts';
import { t } from '../i18n/shell.text.ts';
import type { Locale } from '../i18n/types/locale.type.ts';
import { thaiDigitsToArabic } from './digit-input.util.ts';
import type { Parsed } from './types/parsed.type.ts';

const MONTHS: Record<Locale, string[]> = {
    en: [
        'January',
        'February',
        'March',
        'April',
        'May',
        'June',
        'July',
        'August',
        'September',
        'October',
        'November',
        'December',
    ],
    th: [
        'มกราคม',
        'กุมภาพันธ์',
        'มีนาคม',
        'เมษายน',
        'พฤษภาคม',
        'มิถุนายน',
        'กรกฎาคม',
        'สิงหาคม',
        'กันยายน',
        'ตุลาคม',
        'พฤศจิกายน',
        'ธันวาคม',
    ],
};
/** Thai screens count years in the Buddhist era; data stays in ISO dates. */
const BE_OFFSET = 543;
const shownYear = (year: number, lang: Locale): number => (lang === 'th' ? year + BE_OFFSET : year);
export const DAY_MS = 86_400_000;
export const WEEK_DAYS = 7;
const pad = (n: number): string => String(n).padStart(2, '0');

/** The date of a day or of a moment. */
export const dayOf = (at: string): string => at.slice(0, 10);

function partsOf(iso: string): [year: number, month: number, day: number] {
    const [year = NaN, month = NaN, day = NaN] = dayOf(iso).split('-').map(Number);
    return [year, month, day];
}

/** The calendar day where the user is, which `toISOString()` would not give. */
export function todayIso(now: Date = new Date()): string {
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Accepts ddmmyyyy, d/m/yyyy or yyyy-mm-dd. A year above 2400 is read as Buddhist era. */
export function parseDate(text: string | null | undefined): Parsed<{ iso: string }> {
    const value = thaiDigitsToArabic(text ?? '').trim();
    if (value === '') return null;
    const isoForm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    const match =
        /^(\d{2})(\d{2})(\d{4})$/.exec(value) ??
        /^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{4})$/.exec(value) ??
        (isoForm === null ? null : [value, isoForm[3], isoForm[2], isoForm[1]]);
    if (match === null) return { error: t('Type the date as ddmmyyyy, such as 01022027') };

    const [day, month] = [Number(match[1]), Number(match[2])];
    let year = Number(match[3]);
    if (year > 2400) year -= BE_OFFSET;
    const date = new Date(Date.UTC(year, month - 1, day));
    const exists =
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day;
    if (!exists || year < 1900) return { error: t('There is no such date') };
    return { iso: `${year}-${pad(month)}-${pad(day)}` };
}

/** 2027-02-01 -> 01/02/2027, or 01/02/2570 in Thai. */
export function formatDate(iso: string | null | undefined, lang: Locale = locale): string {
    if (iso === null || iso === undefined || iso === '') return '';
    const [y, m, d] = partsOf(iso);
    return `${pad(d)}/${pad(m)}/${shownYear(y, lang)}`;
}

/** 2027-02-01 -> 1 February 2027 */
export function formatDateLong(iso: string | null | undefined, lang: Locale = locale): string {
    if (iso === null || iso === undefined || iso === '') return '';
    const [y, m, d] = partsOf(iso);
    return `${d} ${MONTHS[lang][m - 1] ?? ''} ${shownYear(y, lang)}`;
}

/** 2027-02-01 -> February 2027 */
export function formatMonth(iso: string, lang: Locale = locale): string {
    const [y, m] = partsOf(iso);
    return `${MONTHS[lang][m - 1] ?? ''} ${shownYear(y, lang)}`;
}

/** 2027-02-01 -> Mon, or จ. */
export function formatWeekday(
    iso: string,
    style: 'narrow' | 'short' | 'long' = 'short',
    lang: Locale = locale,
): string {
    const [y, m, d] = partsOf(iso);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(LOCALE_TAGS[lang], {
        weekday: style,
        timeZone: 'UTC',
    });
}

export function addDays(iso: string, days: number): string {
    const [y, m, d] = partsOf(iso);
    return dayOf(new Date(Date.UTC(y, m - 1, d + days)).toISOString());
}

/** Whole days from `from` to `to`, negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
    return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

/** "930" / "1430" / "14:30" -> "HH:mm" */
export function parseTime(text: string | null | undefined): Parsed<{ time: string }> {
    const value = thaiDigitsToArabic(text ?? '').trim();
    if (value === '') return null;
    const match = /^(\d{1,2})[:.]?(\d{2})$/.exec(value);
    if (match === null || Number(match[1]) > 23 || Number(match[2]) > 59)
        return { error: t('Type the time as hhmm, such as 1430') };
    return { time: `${pad(Number(match[1]))}:${match[2] ?? ''}` };
}
