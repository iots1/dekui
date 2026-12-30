/**
 * The arithmetic of a calendar: weeks of a month, moments of a day, and where entries lie beside
 * one another. A moment is `YYYY-MM-DDTHH:mm`, without a time zone: what a clock on the wall says.
 */
import { addDays, daysBetween } from '../utils/date.util.ts';
import type { CalendarRange } from './calendar.type.ts';

export const DAY_MINUTES = 1440;
/** The finest step of time on the grid. */
export const SLOT_MINUTES = 30;

const pad = (n: number): string => String(n).padStart(2, '0');

export const dayOf = (at: string): string => at.slice(0, 10);

export const minutesOf = (at: string): number =>
    Number(at.slice(11, 13)) * 60 + Number(at.slice(14, 16));

/** `14:30` */
export const timeOf = (at: string): string => at.slice(11, 16);

/** The moment `minutes` after midnight of `day`; more than a day runs into the days after. */
export function atOf(day: string, minutes: number = 0): string {
    const days = Math.floor(minutes / DAY_MINUTES);
    const rest = minutes - days * DAY_MINUTES;
    return `${addDays(day, days)}T${pad(Math.floor(rest / 60))}:${pad(rest % 60)}`;
}

export const addMinutes = (at: string, minutes: number): string =>
    atOf(dayOf(at), minutesOf(at) + minutes);

export const minutesBetween = (from: string, to: string): number =>
    daysBetween(dayOf(from), dayOf(to)) * DAY_MINUTES + minutesOf(to) - minutesOf(from);

/** 0 is Sunday, the first day of a week here. */
export const weekdayIndex = (day: string): number => new Date(`${day}T00:00:00Z`).getUTCDay();

export const weekStart = (day: string): string => addDays(day, -weekdayIndex(day));

export const monthStart = (day: string): string => `${day.slice(0, 7)}-01`;

/** The same day of another month, or its last day when that month is shorter. */
export function addMonths(day: string, months: number): string {
    const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
    const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
    return new Date(Date.UTC(year, month - 1 + months, Math.min(date, last)))
        .toISOString()
        .slice(0, 10);
}

/** The whole weeks that hold the month of `day`, four to six of them. */
export function monthWeeks(day: string): string[][] {
    const first = weekStart(monthStart(day));
    const end = addMonths(monthStart(day), 1);
    const weeks = Math.ceil(daysBetween(first, end) / 7);
    return Array.from({ length: weeks }, (_, week) =>
        Array.from({ length: 7 }, (_, column) => addDays(first, week * 7 + column)),
    );
}

/** The first and the last day something is on. An end at midnight leaves that day free. */
export function daysOf({ start, end }: CalendarRange): { first: string; last: string } {
    const first = dayOf(start);
    const last = dayOf(addMinutes(end, -1));
    return { first, last: last < first ? first : last };
}

export function touches(range: CalendarRange, day: string): boolean {
    const { first, last } = daysOf(range);
    return first <= day && day <= last;
}

/** Drawn across the days, not at its hours: whole days, and anything of a day or longer. */
export const isBanner = ({ start, end, isAllDay }: CalendarRange): boolean =>
    isAllDay || minutesBetween(start, end) >= DAY_MINUTES;

/** Banners first, then by start; of two that start together, the longer first. */
export function inOrder<Item extends CalendarRange>(items: Item[]): Item[] {
    return [...items].sort((a, b) => {
        const byBanner = Number(isBanner(b)) - Number(isBanner(a));
        if (byBanner !== 0) return byBanner;
        const byStart = a.start.localeCompare(b.start);
        return byStart === 0 ? b.end.localeCompare(a.end) : byStart;
    });
}

export interface LanePlace<Item> {
    item: Item;
    /** Zero-based column of its first day shown. */
    column: number;
    length: number;
    lane: number;
    startsBefore: boolean;
    endsAfter: boolean;
}

/** Stacks what lies on `days` days from `from`, each in the highest lane that is free. */
export function lanesOf<Item extends CalendarRange>(
    items: Item[],
    from: string,
    days: number,
): LanePlace<Item>[] {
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

export interface ColumnPlace<Item> {
    item: Item;
    /** Minutes after midnight, cut to the day. */
    top: number;
    bottom: number;
    column: number;
    columns: number;
}

/** What has hours on `day`, side by side where the hours cross. */
export function columnsOf<Item extends CalendarRange>(
    items: Item[],
    day: string,
): ColumnPlace<Item>[] {
    const spans = inOrder(items.filter((item) => !isBanner(item) && touches(item, day))).map(
        (item) => {
            const top = Math.max(0, minutesBetween(atOf(day), item.start));
            const bottom = Math.min(DAY_MINUTES, minutesBetween(atOf(day), item.end));
            // Room for its title, however short it is.
            return { item, top, bottom: Math.max(bottom, top + SLOT_MINUTES) };
        },
    );
    const places: ColumnPlace<Item>[] = [];
    let cluster: ColumnPlace<Item>[] = [];
    let ends: number[] = [];
    const close = (): void => {
        for (const place of cluster) place.columns = ends.length;
        places.push(...cluster);
        cluster = [];
        ends = [];
    };
    for (const span of spans) {
        if (cluster.length > 0 && ends.every((end) => end <= span.top)) close();
        let column = ends.findIndex((end) => end <= span.top);
        if (column < 0) column = ends.length;
        ends[column] = span.bottom;
        cluster.push({ ...span, column, columns: 1 });
    }
    close();
    return places;
}

/** The same length somewhere else. */
export function shifted(range: CalendarRange, minutes: number): CalendarRange {
    return {
        ...range,
        start: addMinutes(range.start, minutes),
        end: addMinutes(range.end, minutes),
    };
}

/** A later or earlier end. It keeps a day when it is whole days, and a slot otherwise. */
export function lengthened(range: CalendarRange, minutes: number): CalendarRange {
    const least = addMinutes(range.start, range.isAllDay ? DAY_MINUTES : SLOT_MINUTES);
    const end = addMinutes(range.end, minutes);
    return { ...range, end: end < least ? least : end };
}

/** Both ends included, in either order: days, or slots of a day. */
export function rangeOf(anchor: string, cursor: string, isAllDay: boolean): CalendarRange {
    const [first, last] = anchor <= cursor ? [anchor, cursor] : [cursor, anchor];
    const step = isAllDay ? DAY_MINUTES : SLOT_MINUTES;
    return { start: first, end: addMinutes(last, step), isAllDay };
}
