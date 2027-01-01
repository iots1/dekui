/** What is sent for an event has a column for each language; the domain has one title. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IEventDraft } from '../calendar/domain/interfaces/event-draft.interface.ts';
import type { ISeriesChange } from '../calendar/domain/interfaces/series-change.interface.ts';
import {
    fromSeriesChangeDto,
    isSeriesChangeDto,
    toEventWriteDto,
    toSeriesChangeDto,
} from '../calendar/infrastructure/event.mapper.ts';

const draft: IEventDraft = {
    calendar_id: 'c1',
    title: { th: 'ประชุม', en: 'Meeting' },
    description: null,
    location: null,
    room_id: null,
    is_all_day: false,
    starts_at: '2027-01-04T09:00',
    ends_at: '2027-01-04T10:00',
    recurrence_rule: null,
    recurring_event_id: null,
    original_starts_at: null,
    status: 'CONFIRMED',
    attendees: null,
    reminder_minutes: [10],
};

test('an event is sent with its title in two columns, and everything else as it is', () => {
    const { title, ...columns } = draft;
    assert.deepEqual(toEventWriteDto(draft), {
        ...columns,
        title_th: title.th,
        title_en: title.en,
    });
});

test('a change of a series passes its guard, and arrives as it was asked for', () => {
    const change: ISeriesChange = {
        scope: 'all',
        shown: {
            original_starts_at: null,
            starts_at: draft.starts_at,
            ends_at: draft.ends_at,
            recurrence_rule: null,
        },
        draft,
    };
    const sent = toSeriesChangeDto(change);
    assert.equal(isSeriesChangeDto(sent), true);
    assert.deepEqual(fromSeriesChangeDto(sent), change);
});
