/**
 * The arithmetic of a calendar: weeks of a month, moments of a day, and where entries lie beside
 * one another. A moment is `YYYY-MM-DDTHH:mm`, without a time zone: what a clock on the wall says.
 */
import {
    DAY_MINUTES,
    HOUR_MINUTES,
    SLOT_MINUTES,
    WEEK_DAYS,
} from '../utils/constants/time.constants.ts';
import { addDays, dayOf, daysBetween } from '../utils/date.util.ts';
import { WORDS_MINUTES } from './constants/calendar.constants.ts';
import type { ICalendarRange } from './interfaces/calendar-range.interface.ts';
import type { IColumnPlace } from './interfaces/column-place.interface.ts';
import type { ILanePlace } from './interfaces/lane-place.interface.ts';

const pad = (part: number): string => String(part).padStart(2, '0');

/** `2027-02` */
export const monthOf = (day: string): string => day.slice(0, 7);

export const minutesOf = (at: string): number =>
    Number(at.slice(11, 13)) * HOUR_MINUTES + Number(at.slice(14, 16));

/** `14:30` */
export const timeOf = (at: string): string => at.slice(11, 16);

/** The moment `minutes` after midnight of `day`; more than a day runs into the days after. */
export function atOf(day: string, minutes: number = 0): string {
    const days = Math.floor(minutes / DAY_MINUTES);
    const rest = minutes - days * DAY_MINUTES;
    return `${addDays(day, days)}T${pad(Math.floor(rest / HOUR_MINUTES))}:${pad(rest % HOUR_MINUTES)}`;
}

/** Minutes after midnight on the clock of the user. */
export const minutesNow = (now: Date = new Date()): number =>
    now.getHours() * HOUR_MINUTES + now.getMinutes();

export const addMinutes = (at: string, minutes: number): string =>
    atOf(dayOf(at), minutesOf(at) + minutes);

export const minutesBetween = (from: string, to: string): number =>
    daysBetween(dayOf(from), dayOf(to)) * DAY_MINUTES + minutesOf(to) - minutesOf(from);

/** 0 is Sunday, the first day of a week here. */
export const weekdayIndex = (day: string): number => new Date(`${day}T00:00:00Z`).getUTCDay();

export const weekStart = (day: string): string => addDays(day, -weekdayIndex(day));

export const monthStart = (day: string): string => `${monthOf(day)}-01`;

/** The same day of another month, or its last day when that month is shorter. */
export function addMonths(day: string, months: number): string {
    const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
    const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
    return dayOf(new Date(Date.UTC(year, month - 1 + months, Math.min(date, last))).toISOString());
}

/** The whole weeks that hold the month of `day`, four to six of them. */
export function monthWeeks(day: string): string[][] {
    const first = weekStart(monthStart(day));
    const end = addMonths(monthStart(day), 1);
    const weeks = Math.ceil(daysBetween(first, end) / WEEK_DAYS);
    return Array.from({ length: weeks }, (_, week) =>
        Array.from({ length: WEEK_DAYS }, (_, column) => addDays(first, week * WEEK_DAYS + column)),
    );
}

/** The first and the last day something is on. An end at midnight leaves that day free. */
export function daysOf({ start, end }: ICalendarRange): { first: string; last: string } {
    const first = dayOf(start);
    const last = dayOf(addMinutes(end, -1));
    return { first, last: last < first ? first : last };
}

export function touches(range: ICalendarRange, day: string): boolean {
    const { first, last } = daysOf(range);
    return first <= day && day <= last;
}

/** Drawn across the days, not at its hours: whole days, and anything of a day or longer. */
export const isBanner = ({ start, end, isAllDay }: ICalendarRange): boolean =>
    isAllDay || minutesBetween(start, end) >= DAY_MINUTES;

/** Banners first, then by start; of two that start together, the longer first. */
export function inOrder<Item extends ICalendarRange>(items: Item[]): Item[] {
    return [...items].sort((a, b) => {
        const byBanner = Number(isBanner(b)) - Number(isBanner(a));
        if (byBanner !== 0) return byBanner;
        const byStart = a.start.localeCompare(b.start);
        return byStart === 0 ? b.end.localeCompare(a.end) : byStart;
    });
}

/** Stacks what lies on `days` days from `from`, each in the highest lane that is free. */
export function lanesOf<Item extends ICalendarRange>(
    items: Item[],
    from: string,
    days: number,
): ILanePlace<Item>[] {
    const taken: number[] = [];
    return inOrder(items).flatMap((item) => {
        const { first, last } = daysOf(item);
        const begin = daysBetween(from, first);
        const end = daysBetween(from, last) + 1;
        if (end <= 0 || begin >= days) return [];
        const column = Math.max(0, begin);
        const length = Math.min(days, end) - column;
        let lane = taken.findIndex((until) => until <= column);
        if (lane < 0) lane = taken.length;
        taken[lane] = column + length;
        return [{ item, column, length, lane, startsBefore: begin < 0, endsAfter: end > days }];
    });
}

/**
 * Widens each entry of a cluster to the right. One that starts at least WORDS_MINUTES later is not in
 * the way: it is drawn over, below the words.
 */
function widen<Item>(cluster: IColumnPlace<Item>[], columns: number): void {
    for (const place of cluster) {
        const beside = cluster.filter(
            (other) =>
                other.column > place.column && other.top < place.bottom && place.top < other.bottom,
        );
        const inTheWay = beside.filter((other) => other.top < place.top + WORDS_MINUTES);
        const until = Math.min(columns, ...inTheWay.map((other) => other.column));
        const over = beside.filter((other) => other.column < until);
        place.columns = columns;
        place.span = until - place.column;
        place.clear = Math.min(place.bottom, ...over.map((other) => other.top)) - place.top;
    }
}

/** What has hours on `day`, side by side where the hours cross. */
export function columnsOf<Item extends ICalendarRange>(
    items: Item[],
    day: string,
): IColumnPlace<Item>[] {
    const spans = inOrder(items.filter((item) => !isBanner(item) && touches(item, day))).map(
        (item) => {
            const top = Math.max(0, minutesBetween(atOf(day), item.start));
            const bottom = Math.min(DAY_MINUTES, minutesBetween(atOf(day), item.end));
            // Room for its title, however short it is.
            return { item, top, bottom: Math.max(bottom, top + SLOT_MINUTES) };
        },
    );
    const places: IColumnPlace<Item>[] = [];
    let cluster: IColumnPlace<Item>[] = [];
    let ends: number[] = [];
    const close = (): void => {
        widen(cluster, ends.length);
        places.push(...cluster);
        cluster = [];
        ends = [];
    };
    for (const span of spans) {
        if (cluster.length > 0 && ends.every((end) => end <= span.top)) close();
        let column = ends.findIndex((end) => end <= span.top);
        if (column < 0) column = ends.length;
        ends[column] = span.bottom;
        cluster.push({ ...span, column, columns: 1, span: 1, clear: span.bottom - span.top });
    }
    close();
    return places;
}

/** The same length somewhere else. */
export function shifted(range: ICalendarRange, minutes: number): ICalendarRange {
    return {
        ...range,
        start: addMinutes(range.start, minutes),
        end: addMinutes(range.end, minutes),
    };
}

/** A later or earlier end. It keeps a day when it is whole days, and a slot otherwise. */
export function lengthened(range: ICalendarRange, minutes: number): ICalendarRange {
    const least = addMinutes(range.start, range.isAllDay ? DAY_MINUTES : SLOT_MINUTES);
    const end = addMinutes(range.end, minutes);
    return { ...range, end: end < least ? least : end };
}

/** Both ends included, in either order: days, or slots of a day. */
export function rangeOf(anchor: string, cursor: string, isAllDay: boolean): ICalendarRange {
    const [first, last] = anchor <= cursor ? [anchor, cursor] : [cursor, anchor];
    const step = isAllDay ? DAY_MINUTES : SLOT_MINUTES;
    return { start: first, end: addMinutes(last, step), isAllDay };
}
