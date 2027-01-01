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
    WEEK_DAYS,
    weekdayIndex,
} from '@dekui/desktop-shell';

import {
    FREQUENCIES,
    MAX_RULE_INTERVAL,
    RULE_WEEKDAYS,
} from '../constants/recurrence.constants.ts';
import type { IOccurrence } from '../interfaces/occurrence.interface.ts';
import type { IRule } from '../interfaces/rule.interface.ts';
import type { ICalendarEvent } from '../models/calendar-event.model.ts';
import type { Frequency } from '../types/frequency.type.ts';

const isFrequency = (value: string | undefined): value is Frequency =>
    FREQUENCIES.some((frequency) => frequency === value);

/** Digits and nothing else: null for any other text, an empty one included. */
const wholeNumberOf = (text: string): number | null => (/^\d+$/.test(text) ? Number(text) : null);

/** The day of an UNTIL, with or without a time behind it. Null when it is not a real date. */
function untilDayOf(text: string): string | null {
    const match = /^(\d{4})(\d{2})(\d{2})(?:T(?:[01]\d|2[0-3])[0-5]\d[0-5]\dZ?)?$/.exec(text);
    if (match === null) return null;
    const [, year = '', month = '', day = ''] = match;
    const iso = `${year}-${month}-${day}`;
    // A date that does not exist, such as 30 February, comes back as another one.
    return addDays(iso, 0) === iso ? iso : null;
}

export function formatRule({ freq, interval, byDay, until, count }: IRule): string {
    const parts = [`FREQ=${freq}`];
    if (interval > 1) parts.push(`INTERVAL=${interval}`);
    if (freq === 'WEEKLY' && byDay.length > 0) {
        const days = [...byDay].sort((a, b) => a - b).map((day) => RULE_WEEKDAYS[day] ?? '');
        parts.push(`BYDAY=${days.join(',')}`);
    }
    if (count !== null) parts.push(`COUNT=${count}`);
    else if (until !== null) parts.push(`UNTIL=${until.replaceAll('-', '')}`);
    return parts.join(';');
}

export function parseRule(text: string | null | undefined): IRule | null {
    const parts = new Map(
        (text ?? '').split(';').map((part): [string, string] => {
            const [key = '', value = ''] = part.split('=');
            return [key, value];
        }),
    );
    const freq = parts.get('FREQ');
    if (!isFrequency(freq)) return null;
    const interval = wholeNumberOf(parts.get('INTERVAL') ?? '1');
    const countText = parts.get('COUNT');
    const count = countText === undefined ? null : wholeNumberOf(countText);
    const untilText = parts.get('UNTIL');
    const until = untilText === undefined ? null : untilDayOf(untilText);
    // To guess at a broken part could repeat an event without end, or lose it.
    if (interval === null || interval < 1 || interval > MAX_RULE_INTERVAL) return null;
    if (countText !== undefined && (count === null || count < 1)) return null;
    if (untilText !== undefined && until === null) return null;
    return {
        freq,
        interval,
        byDay: (parts.get('BYDAY') ?? '')
            .split(',')
            .map((day) => RULE_WEEKDAYS.indexOf(day))
            .filter((day) => day >= 0),
        until,
        count,
    };
}

/** The days of the `index`-th period after the first: a day, a week, a month or a year. */
function periodOf(rule: IRule, first: string, index: number): { from: string; days: string[] } {
    const step = index * rule.interval;
    if (rule.freq === 'DAILY') {
        const day = addDays(first, step);
        return { from: day, days: [day] };
    }
    if (rule.freq === 'WEEKLY') {
        // RFC 5545 counts weeks from Monday unless the rule says otherwise.
        const monday = addDays(
            first,
            step * WEEK_DAYS - ((weekdayIndex(first) + WEEK_DAYS - 1) % WEEK_DAYS),
        );
        const wanted = rule.byDay.length > 0 ? rule.byDay : [weekdayIndex(first)];
        const offsets = wanted
            .map((day) => (day + WEEK_DAYS - 1) % WEEK_DAYS)
            .sort((a, b) => a - b);
        return { from: monday, days: offsets.map((offset) => addDays(monday, offset)) };
    }
    const day = addMonths(first, step * (rule.freq === 'MONTHLY' ? 1 : 12));
    // A month without that date is passed over, as the standard says.
    return { from: day, days: day.slice(8) === first.slice(8) ? [day] : [] };
}

/** The moments a series starts at, from its first to the last one before the day `before`. */
export function startsOf(rule: IRule, first: string, before: string): string[] {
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

const keyOf = (id: string, originalStart: string | null): string =>
    originalStart === null ? id : `${id}@${originalStart}`;

/** Everything that touches the days `[from, to)`, series unfolded. */
export function occurrencesOf(events: ICalendarEvent[], from: string, to: string): IOccurrence[] {
    const begin = atOf(from);
    const end = atOf(to);
    const series = new Map(
        events.filter((event) => event.recurrence_rule !== null).map((event) => [event.id, event]),
    );
    const replaced = new Set(
        events
            .filter((event) => event.recurring_event_id !== null)
            .map((event) => keyOf(event.recurring_event_id ?? '', event.original_starts_at)),
    );

    return events.flatMap((event): IOccurrence[] => {
        const rule = parseRule(event.recurrence_rule);
        if (rule === null) {
            // Another program may read the rule, but here only its own start is known.
            const isUnreadSeries =
                event.recurrence_rule !== null && event.recurring_event_id === null;
            const master = isUnreadSeries
                ? event
                : (series.get(event.recurring_event_id ?? '') ?? null);
            const originalStart = isUnreadSeries ? event.starts_at : event.original_starts_at;
            const key = keyOf(master?.id ?? event.id, originalStart);
            // One that stands in for an occurrence of a series that is gone is gone with it.
            const isOrphan = event.recurring_event_id !== null && master === null;
            const isOutside = event.ends_at <= begin || event.starts_at >= end;
            const isReplaced = isUnreadSeries && replaced.has(key);
            if (isOrphan || isOutside || isReplaced || event.status === 'CANCELLED') return [];
            const { starts_at, ends_at } = event;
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
export function nextStartOf(event: ICalendarEvent, day: string): string {
    const rule = parseRule(event.recurrence_rule);
    if (rule === null) return event.starts_at;
    // Far enough for a yearly series that skips leap days.
    const starts = startsOf(rule, event.starts_at, addMonths(day, 100));
    return starts.find((start) => dayOf(start) >= day) ?? starts.at(-1) ?? event.starts_at;
}

/** How many times a series happens before the day `day`. */
export const countBefore = (rule: IRule, first: string, day: string): number =>
    startsOf(rule, first, day).length;

/** The same weekdays, carried along when the series is moved by whole days. */
export const turnedDays = (byDay: number[], days: number): number[] =>
    byDay.map((day) => (((day + days) % WEEK_DAYS) + WEEK_DAYS) % WEEK_DAYS);
