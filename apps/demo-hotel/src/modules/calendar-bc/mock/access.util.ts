/** What a request to a table of this context needs, when it depends on what is written. */
import type { IMockWrite, MockNeed } from '@dekui/desktop-shell/mock';

import { CALENDAR_PERMISSIONS } from '../calendar/domain/constants/permissions.constants.ts';

/** A row that changes one occurrence of a series, rather than standing by itself. */
const isOfSeries = (seriesId: unknown): boolean => typeof seriesId === 'string' && seriesId !== '';

/** Whoever opens the calendar shows and hides its calendars. Nothing else of them is written. */
export const calendarUpdateNeedOf = ({ changed }: IMockWrite): MockNeed =>
    changed.every((column) => column === 'is_visible') ? CALENDAR_PERMISSIONS.main : [];

/** A cancelled occurrence is a deletion, and a changed one a change of its series. */
export function eventCreateNeedOf({ values }: IMockWrite): MockNeed {
    if (values['status'] === 'CANCELLED') return CALENDAR_PERMISSIONS.delete;
    return isOfSeries(values['recurring_event_id'])
        ? CALENDAR_PERMISSIONS.update
        : CALENDAR_PERMISSIONS.create;
}

export function eventUpdateNeedOf({ values, changed }: IMockWrite): MockNeed {
    if (changed.includes('status') && values['status'] === 'CANCELLED') {
        return CALENDAR_PERMISSIONS.delete;
    }
    const isAnswer = changed.length > 0 && changed.every((column) => column === 'attendees');
    return isAnswer ? CALENDAR_PERMISSIONS.answer : CALENDAR_PERMISSIONS.update;
}

/** Changing a whole series drops its single changes: that is a change, not a deletion. */
export const eventDeleteNeedOf = ({ row }: IMockWrite): MockNeed =>
    isOfSeries(row?.['recurring_event_id'])
        ? [CALENDAR_PERMISSIONS.update, CALENDAR_PERMISSIONS.delete]
        : CALENDAR_PERMISSIONS.delete;
