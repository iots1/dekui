/**
 * A series is one event with a rule; its occurrences are worked out when they are shown. The rule
 * is the part of RFC 5545 that this calendar writes: FREQ, INTERVAL, BYDAY, UNTIL and COUNT.
 */
import {
    addDays,
    addMinutes,
    addMonths,
    atOf,
    dayOf,
    minutesBetween,
    weekdayIndex,
} from '@dekui/desktop-shell';

import type { CalendarEvent } from './event.model.ts';

export type Frequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface Rule {
    freq: Frequency;
    interval: number;
    /** Weekly only: 0 is Sunday. Empty means the weekday it starts on. */
    byDay: number[];
    /** The last day it may fall on. */
    until: string | null;
    count: number | null;
}

const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const FREQUENCIES: readonly Frequency[] = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'];

const isFrequency = (value: string | undefined): value is Frequency =>
    FREQUENCIES.some((frequency) => frequency === value);

export function formatRule({ freq, interval, byDay, until, count }: Rule): string {
    const parts = [`FREQ=${freq}`];
    if (interval > 1) parts.push(`INTERVAL=${interval}`);
    if (freq === 'WEEKLY' && byDay.length > 0) {
        const days = [...byDay].sort((a, b) => a - b).map((day) => WEEKDAYS[day] ?? '');
        parts.push(`BYDAY=${days.join(',')}`);
    }
    if (count !== null) parts.push(`COUNT=${count}`);
    else if (until !== null) parts.push(`UNTIL=${until.replaceAll('-', '')}`);
    return parts.join(';');
}

export function parseRule(text: string | null | undefined): Rule | null {
    const parts = new Map(
        (text ?? '').split(';').map((part): [string, string] => {
            const [key = '', value = ''] = part.split('=');
            return [key, value];
        }),
    );
    const freq = parts.get('FREQ');
    if (!isFrequency(freq)) return null;
    const until = /^(\d{4})(\d{2})(\d{2})/.exec(parts.get('UNTIL') ?? '');
    const count = Number(parts.get('COUNT') ?? 0);
    return {
        freq,
        interval: Math.max(1, Number(parts.get('INTERVAL') ?? 1)),
        byDay: (parts.get('BYDAY') ?? '')
            .split(',')
            .map((day) => WEEKDAYS.indexOf(day))
            .filter((day) => day >= 0),
        until: until === null ? null : `${until[1] ?? ''}-${until[2] ?? ''}-${until[3] ?? ''}`,
        count: count > 0 ? count : null,
    };
}

/** The days of the `index`-th period after the first: a day, a week, a month or a year. */
function periodOf(rule: Rule, first: string, index: number): { from: string; days: string[] } {
    const step = index * rule.interval;
    if (rule.freq === 'DAILY') {
        const day = addDays(first, step);
        return { from: day, days: [day] };
    }
    if (rule.freq === 'WEEKLY') {
        // RFC 5545 counts weeks from Monday unless the rule says otherwise.
        const monday = addDays(first, step * 7 - ((weekdayIndex(first) + 6) % 7));
        const wanted = rule.byDay.length > 0 ? rule.byDay : [weekdayIndex(first)];
        const offsets = wanted.map((day) => (day + 6) % 7).sort((a, b) => a - b);
        return { from: monday, days: offsets.map((offset) => addDays(monday, offset)) };
    }
    const day = addMonths(first, step * (rule.freq === 'MONTHLY' ? 1 : 12));
    // A month without that date is passed over, as the standard says.
    return { from: day, days: day.slice(8) === first.slice(8) ? [day] : [] };
}

/** The moments a series starts at, from its first to the last one before the day `before`. */
export function startsOf(rule: Rule, first: string, before: string): string[] {
    const firstDay = dayOf(first);
    const time = first.slice(10);
    const found: string[] = [];
    for (let index = 0; ; index += 1) {
        const period = periodOf(rule, firstDay, index);
        if (period.from >= before) return found;
        for (const day of period.days) {
            if (day < firstDay) continue;
            if (day >= before || (rule.until !== null && day > rule.until)) return found;
            if (rule.count !== null && found.length >= rule.count) return found;
            found.push(`${day}${time}`);
        }
    }
}

export interface Occurrence {
    /** The row that says what it is: the series, or the occurrence changed on its own. */
    event: CalendarEvent;
    /** Stays the same while the occurrence does, however it is changed. */
    key: string;
    /** The series it belongs to, or null for an event that happens once. */
    series: CalendarEvent | null;
    /** When the series would have it, or null for an event that happens once. */
    originalStart: string | null;
    starts_at: string;
    ends_at: string;
}

const keyOf = (id: string, originalStart: string | null): string =>
    originalStart === null ? id : `${id}@${originalStart}`;

/** Everything that touches the days `[from, to)`, series unfolded. */
export function occurrencesOf(events: CalendarEvent[], from: string, to: string): Occurrence[] {
    const begin = atOf(from);
    const end = atOf(to);
    const series = new Map(events.filter((e) => e.recurrence_rule !== null).map((e) => [e.id, e]));
    const replaced = new Set(
        events
            .filter((e) => e.recurring_event_id !== null)
            .map((e) => keyOf(e.recurring_event_id ?? '', e.original_starts_at)),
    );

    return events.flatMap((event): Occurrence[] => {
        const rule = parseRule(event.recurrence_rule);
        if (rule === null) {
            const master = series.get(event.recurring_event_id ?? '') ?? null;
            // One that stands in for an occurrence of a series that is gone is gone with it.
            const isOrphan = event.recurring_event_id !== null && master === null;
            const isOutside = event.ends_at <= begin || event.starts_at >= end;
            if (isOrphan || isOutside || event.status === 'CANCELLED') return [];
            const { starts_at, ends_at, original_starts_at: originalStart } = event;
            const key = keyOf(master?.id ?? event.id, originalStart);
            return [{ event, key, series: master, originalStart, starts_at, ends_at }];
        }
        const length = minutesBetween(event.starts_at, event.ends_at);
        return startsOf(rule, event.starts_at, to).flatMap((start) => {
            const key = keyOf(event.id, start);
            const ends_at = addMinutes(start, length);
            if (replaced.has(key) || ends_at <= begin) return [];
            return [{ event, key, series: event, originalStart: start, starts_at: start, ends_at }];
        });
    });
}

/** The first occurrence on or after `day`, or the last one before when the series is over. */
export function nextStartOf(event: CalendarEvent, day: string): string {
    const rule = parseRule(event.recurrence_rule);
    if (rule === null) return event.starts_at;
    // Far enough for a yearly series that skips leap days.
    const starts = startsOf(rule, event.starts_at, addMonths(day, 100));
    return starts.find((start) => dayOf(start) >= day) ?? starts.at(-1) ?? event.starts_at;
}

/** How many times a series happens before the day `day`. */
export const countBefore = (rule: Rule, first: string, day: string): number =>
    startsOf(rule, first, day).length;

/** The same weekdays, carried along when the series is moved by whole days. */
export const turnedDays = (byDay: number[], days: number): number[] =>
    byDay.map((day) => (((day + days) % 7) + 7) % 7);
