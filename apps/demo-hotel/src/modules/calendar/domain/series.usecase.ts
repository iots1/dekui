/** What changing or deleting one occurrence means for the rows of a series. */
import { addDays, addMinutes, dayOf, minutesBetween } from '@dekui/desktop-shell';

import { dayShift, draftOf, type CalendarEvent, type EventDraft } from './event.model.ts';
import {
    countBefore,
    formatRule,
    parseRule,
    turnedDays,
    type Occurrence,
} from './recurrence.usecase.ts';

/** This one only, this and the ones after it, or the whole series. */
export type Scope = 'this' | 'following' | 'all';

export interface Changes {
    create: EventDraft[];
    update: { id: string; draft: EventDraft }[];
    remove: string[];
}

const none = (): Changes => ({ create: [], update: [], remove: [] });

/** The rows that stand in for single occurrences of a series, from a moment on. */
const exceptionsOf = (
    events: CalendarEvent[],
    seriesId: string,
    from: string = '',
): CalendarEvent[] =>
    events.filter((e) => e.recurring_event_id === seriesId && (e.original_starts_at ?? '') >= from);

/** The series as it was, ending the day before `start`. */
function endedBefore(series: CalendarEvent, start: string): EventDraft {
    const rule = parseRule(series.recurrence_rule);
    const recurrence_rule =
        rule === null
            ? null
            : formatRule({ ...rule, count: null, until: addDays(dayOf(start), -1) });
    return { ...draftOf(series), recurrence_rule };
}

/** An occurrence changed on its own: a row that names its series and the start it replaces. */
function alone(
    occurrence: Occurrence,
    series: CalendarEvent,
    draft: EventDraft,
    changes: Changes,
): Changes {
    const own: EventDraft = {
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
    events: CalendarEvent[],
    occurrence: Occurrence,
    series: CalendarEvent,
    draft: EventDraft,
): Changes {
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
    const next: EventDraft = {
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
        remove: isRearranged ? exceptionsOf(events, series.id).map((e) => e.id) : [],
    };
}

/** `draft` is the occurrence as it should be, its own start and end included. */
export function changeOccurrence(
    events: CalendarEvent[],
    occurrence: Occurrence,
    draft: EventDraft,
    scope: Scope,
): Changes {
    const { series, originalStart } = occurrence;
    if (series === null || originalStart === null) {
        return { ...none(), update: [{ id: occurrence.event.id, draft }] };
    }
    if (scope === 'this') return alone(occurrence, series, draft, none());
    // From the first one on is the whole of it.
    if (scope === 'all' || originalStart === series.starts_at) {
        return whole(events, occurrence, series, draft);
    }
    let { recurrence_rule } = draft;
    const rule = parseRule(recurrence_rule);
    if (rule !== null && rule.count !== null && recurrence_rule === series.recurrence_rule) {
        const done = countBefore(rule, series.starts_at, dayOf(originalStart));
        recurrence_rule = formatRule({ ...rule, count: Math.max(1, rule.count - done) });
    }
    return {
        create: [{ ...draft, recurrence_rule, recurring_event_id: null, original_starts_at: null }],
        update: [{ id: series.id, draft: endedBefore(series, originalStart) }],
        remove: exceptionsOf(events, series.id, originalStart).map((e) => e.id),
    };
}

export function removeOccurrence(
    events: CalendarEvent[],
    occurrence: Occurrence,
    scope: Scope,
): Changes {
    const { series, originalStart, event } = occurrence;
    if (series === null || originalStart === null) return { ...none(), remove: [event.id] };
    if (scope === 'this') {
        const gone: EventDraft = {
            ...draftOf(event),
            starts_at: occurrence.starts_at,
            ends_at: occurrence.ends_at,
            status: 'CANCELLED',
        };
        return alone(occurrence, series, gone, none());
    }
    if (scope === 'all' || originalStart === series.starts_at) {
        return { ...none(), remove: [...exceptionsOf(events, series.id), series].map((e) => e.id) };
    }
    return {
        create: [],
        update: [{ id: series.id, draft: endedBefore(series, originalStart) }],
        remove: exceptionsOf(events, series.id, originalStart).map((e) => e.id),
    };
}
