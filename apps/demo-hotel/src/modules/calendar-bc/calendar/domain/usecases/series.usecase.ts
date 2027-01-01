/** What changing or deleting one occurrence means for the rows of a series. */
import { addDays, addMinutes, dayOf, minutesBetween } from '@dekui/desktop-shell';

import type { Outcome } from '../../../../../shared/domain/types/outcome.type.ts';
import type { IChanges } from '../interfaces/changes.interface.ts';
import type { IEventDraft } from '../interfaces/event-draft.interface.ts';
import type { IOccurrence } from '../interfaces/occurrence.interface.ts';
import type { IShownOccurrence } from '../interfaces/shown-occurrence.interface.ts';
import type { ICalendarEvent } from '../models/calendar-event.model.ts';
import type { Scope } from '../types/scope.type.ts';
import type { SeriesRefusal } from '../types/series-refusal.type.ts';
import { dayShift, draftOf } from './event-draft.usecase.ts';
import {
    countBefore,
    formatRule,
    occurrencesOf,
    parseRule,
    turnedDays,
} from './recurrence.usecase.ts';

const none = (): IChanges => ({ create: [], update: [], remove: [] });

/** The row that a change of this occurrence is asked of: its series, or the event itself. */
export const seriesIdOf = ({ series, event }: IOccurrence): string => series?.id ?? event.id;

export const shownOf = ({
    originalStart,
    starts_at,
    ends_at,
    series,
}: IOccurrence): IShownOccurrence => ({
    original_starts_at: originalStart,
    starts_at,
    ends_at,
    recurrence_rule: series?.recurrence_rule ?? null,
});

/** The occurrence that a page showed, worked out from these rows: refused when it is not there. */
export function occurrenceShown(
    events: ICalendarEvent[],
    seriesId: string,
    shown: IShownOccurrence,
): Outcome<IOccurrence, SeriesRefusal> {
    // A day on each side: one of no length at midnight still stands in the range.
    const from = addDays(dayOf(shown.starts_at), -1);
    const to = addDays(dayOf(shown.ends_at), 1);
    const found = occurrencesOf(events, from, to).find((occurrence) => {
        const now = shownOf(occurrence);
        return (
            seriesIdOf(occurrence) === seriesId &&
            now.original_starts_at === shown.original_starts_at &&
            now.starts_at === shown.starts_at &&
            now.ends_at === shown.ends_at &&
            now.recurrence_rule === shown.recurrence_rule
        );
    });
    return found === undefined ? { error: { code: 'EVENT_CHANGED' } } : { result: found };
}

/** The rows that stand in for single occurrences of a series, from a moment on. */
const exceptionsOf = (
    events: ICalendarEvent[],
    seriesId: string,
    from: string = '',
): ICalendarEvent[] =>
    events.filter(
        (event) =>
            event.recurring_event_id === seriesId && (event.original_starts_at ?? '') >= from,
    );

/** The series as it was, ending the day before `start`. */
function endedBefore(series: ICalendarEvent, start: string): IEventDraft {
    const rule = parseRule(series.recurrence_rule);
    // A rule that cannot be read cannot be ended, and without one the earlier changes are lost.
    if (rule === null) return draftOf(series);
    const ended = { ...rule, count: null, until: addDays(dayOf(start), -1) };
    return { ...draftOf(series), recurrence_rule: formatRule(ended) };
}

/** An occurrence changed on its own: a row that names its series and the start it replaces. */
function alone(
    occurrence: IOccurrence,
    series: ICalendarEvent,
    draft: IEventDraft,
    changes: IChanges,
): IChanges {
    const own: IEventDraft = {
        ...draft,
        recurrence_rule: null,
        recurring_event_id: series.id,
        original_starts_at: occurrence.originalStart,
    };
    if (occurrence.event.id === series.id) changes.create.push(own);
    else changes.update.push({ id: occurrence.event.id, draft: own });
    return changes;
}

/**
 * The whole series takes the content of `draft`, and moves as far as this occurrence moved. A new
 * time or rule leaves nothing for the single changes to stand in for, so they go.
 */
function whole(
    events: ICalendarEvent[],
    occurrence: IOccurrence,
    series: ICalendarEvent,
    draft: IEventDraft,
): IChanges {
    const shift = minutesBetween(occurrence.starts_at, draft.starts_at);
    const length = minutesBetween(draft.starts_at, draft.ends_at);
    const starts_at = addMinutes(series.starts_at, shift);
    let { recurrence_rule } = draft;
    const rule = parseRule(recurrence_rule);
    const days = dayShift(occurrence.starts_at, draft.starts_at);
    // Moved to another weekday without the weekdays being rewritten: they move along.
    if (rule !== null && days !== 0 && recurrence_rule === series.recurrence_rule) {
        recurrence_rule = formatRule({ ...rule, byDay: turnedDays(rule.byDay, days) });
    }
    const next: IEventDraft = {
        ...draft,
        starts_at,
        ends_at: addMinutes(starts_at, length),
        recurrence_rule,
        recurring_event_id: null,
        original_starts_at: null,
    };
    const isRearranged = shift !== 0 || recurrence_rule !== series.recurrence_rule;
    return {
        create: [],
        update: [{ id: series.id, draft: next }],
        remove: isRearranged ? exceptionsOf(events, series.id).map(({ id }) => id) : [],
    };
}

/**
 * The rule of the new series that starts at `draft`. While the user left it alone it follows the
 * occurrence to its new day, or the series would not fall on the day it starts.
 */
function followingRule(
    series: ICalendarEvent,
    originalStart: string,
    draft: IEventDraft,
): string | null {
    const { recurrence_rule } = draft;
    const rule = parseRule(recurrence_rule);
    if (rule === null || recurrence_rule !== series.recurrence_rule) return recurrence_rule;
    const start = dayOf(draft.starts_at);
    const done = countBefore(rule, series.starts_at, dayOf(originalStart));
    const next = formatRule({
        ...rule,
        byDay: turnedDays(rule.byDay, dayShift(originalStart, draft.starts_at)),
        count: rule.count === null ? null : Math.max(1, rule.count - done),
        until: rule.until !== null && rule.until < start ? start : rule.until,
    });
    // The text as it was written may hold more than is read here.
    return next === formatRule(rule) ? recurrence_rule : next;
}

/** `draft` is the occurrence as it should be, its own start and end included. */
export function changeOccurrence(
    events: ICalendarEvent[],
    occurrence: IOccurrence,
    draft: IEventDraft,
    scope: Scope,
): IChanges {
    const { series, originalStart } = occurrence;
    if (series === null || originalStart === null) {
        return { ...none(), update: [{ id: occurrence.event.id, draft }] };
    }
    if (scope === 'this') return alone(occurrence, series, draft, none());
    // From the first one on is the whole of it.
    if (scope === 'all' || originalStart === series.starts_at) {
        return whole(events, occurrence, series, draft);
    }
    const recurrence_rule = followingRule(series, originalStart, draft);
    return {
        create: [{ ...draft, recurrence_rule, recurring_event_id: null, original_starts_at: null }],
        update: [{ id: series.id, draft: endedBefore(series, originalStart) }],
        remove: exceptionsOf(events, series.id, originalStart).map(({ id }) => id),
    };
}

export function removeOccurrence(
    events: ICalendarEvent[],
    occurrence: IOccurrence,
    scope: Scope,
): IChanges {
    const { series, originalStart, event } = occurrence;
    if (series === null || originalStart === null) return { ...none(), remove: [event.id] };
    if (scope === 'this') {
        const gone: IEventDraft = {
            ...draftOf(event),
            starts_at: occurrence.starts_at,
            ends_at: occurrence.ends_at,
            status: 'CANCELLED',
        };
        return alone(occurrence, series, gone, none());
    }
    if (scope === 'all' || originalStart === series.starts_at) {
        return {
            ...none(),
            remove: [...exceptionsOf(events, series.id), series].map(({ id }) => id),
        };
    }
    return {
        create: [],
        update: [{ id: series.id, draft: endedBefore(series, originalStart) }],
        remove: exceptionsOf(events, series.id, originalStart).map(({ id }) => id),
    };
}
