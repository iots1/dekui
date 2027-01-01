/** What the form of an event asks of the server, and what it says when the server refuses. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '@dekui/desktop-shell';

import type { IEventDraft } from '../calendar/domain/interfaces/event-draft.interface.ts';
import type { IOccurrence } from '../calendar/domain/interfaces/occurrence.interface.ts';
import type { ISeriesChange } from '../calendar/domain/interfaces/series-change.interface.ts';
import type { ICalendarEvent } from '../calendar/domain/models/calendar-event.model.ts';
import type { Scope } from '../calendar/domain/types/scope.type.ts';
import { formOf } from '../calendar/domain/usecases/event-form.usecase.ts';
import { occurrencesOf } from '../calendar/domain/usecases/recurrence.usecase.ts';
import { createEventEditSave } from '../calendar/presenter/event-save.util.ts';

const repeating: IEventDraft = {
    calendar_id: 'k1',
    title: { th: 'ประชุม', en: null },
    description: null,
    location: null,
    room_id: null,
    is_all_day: false,
    starts_at: '2027-01-04T09:00',
    ends_at: '2027-01-04T10:00',
    recurrence_rule: 'FREQ=DAILY',
    recurring_event_id: null,
    original_starts_at: null,
    status: 'CONFIRMED',
    attendees: [],
    reminder_minutes: [],
};

const series: ICalendarEvent = { ...repeating, id: 'e1' };

function secondDay(): IOccurrence {
    const [occurrence] = occurrencesOf([series], '2027-01-05', '2027-01-06');
    assert.ok(occurrence !== undefined);
    return occurrence;
}

test('event form: which events is asked over the form; going back to it writes nothing', async () => {
    const asked: [string, ISeriesChange][] = [];
    let answer: Scope | null = null;
    const offered: boolean[] = [];
    const save = createEventEditSave({
        calendar: {
            create: () => Promise.resolve(series),
            changeOccurrence: (seriesId, change) => {
                asked.push([seriesId, change]);
                return Promise.resolve(series);
            },
        },
        occurrence: secondDay(),
        before: repeating,
        askScope: (canBeAlone) => {
            offered.push(canBeAlone);
            return Promise.resolve(answer);
        },
    });
    const form = formOf(repeating);

    assert.equal(await save(form), null);
    assert.equal(asked.length, 0);
    answer = 'this';
    await save(form);
    const [[seriesId, change] = []] = asked;
    assert.deepEqual([seriesId, change?.scope], ['e1', 'this']);
    assert.deepEqual(change?.shown, {
        original_starts_at: '2027-01-05T09:00',
        starts_at: '2027-01-05T09:00',
        ends_at: '2027-01-05T10:00',
        recurrence_rule: 'FREQ=DAILY',
    });
    // A new rule is of the series, so one day of it is not offered.
    await save({ ...form, repeat: 'WEEKLY', is_on_1: true });
    assert.deepEqual(offered, [true, true, false]);
});

/** The form over a server that answers a change with this. */
const refusedBy = (error: Error): ReturnType<typeof createEventEditSave> =>
    createEventEditSave({
        calendar: {
            create: () => Promise.reject(error),
            changeOccurrence: () => Promise.reject(error),
        },
        occurrence: secondDay(),
        before: repeating,
        askScope: () => Promise.resolve('this'),
    });

test('event form: a refusal of the server is told in the words of the rule', async () => {
    const refusal = new ApiError(409, {
        status: { code: 409001, message: 'Refused' },
        errors: [{ code: 'EVENT_CHANGED', title: 'Conflict', detail: 'Refused: EVENT_CHANGED' }],
    });
    const form = formOf(repeating);
    await assert.rejects(refusedBy(refusal)(form), {
        message: 'This event was changed meanwhile. Open it again',
    });
    await assert.rejects(refusedBy(new ApiError(403))(form), { name: 'ApiError', status: 403 });
});
