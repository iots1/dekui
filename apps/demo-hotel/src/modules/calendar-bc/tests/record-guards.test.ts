import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Guard } from '@dekui/desktop-shell';

import { isCalendarEvent } from '../calendar/domain/models/calendar-event.model.ts';
import { isCalendarInfo } from '../calendar/domain/models/calendar-info.model.ts';
import { isSeriesRefusal, isSeriesRemoval } from '../calendar/domain/series-guard.util.ts';
import { isEventWriteDTO, isSeriesChangeDTO } from '../calendar/infrastructure/event.mapper.ts';

/** Accepts the record, and refuses it when any one field is gone. */
function assertEveryField<Value>(isRecord: Guard<Value>, record: object): void {
    assert.equal(isRecord(record), true);
    for (const field of Object.keys(record)) {
        const without = Object.fromEntries(Object.entries(record).filter(([key]) => key !== field));
        assert.equal(isRecord(without), false, field);
    }
}

const calendar = {
    id: 'c1',
    code: 'STAYS',
    name: { th: 'การเข้าพัก', en: 'Stays' },
    color: 'purple',
    is_visible: true,
};

const event = {
    id: 'e1',
    calendar_id: 'c1',
    title: { th: 'ประชุม', en: null },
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
    attendees: [{ name: 'Mali', response: 'ACCEPTED' }],
    reminder_minutes: [10],
};

test('a calendar has every field and a known colour', () => {
    assertEveryField(isCalendarInfo, calendar);
    assert.equal(isCalendarInfo({ ...calendar, color: 'pink' }), false);
    assert.equal(isCalendarInfo({ ...calendar, is_visible: 'false' }), false);
});

test('an event has every field, a known status and whole attendees', () => {
    assertEveryField(isCalendarEvent, event);
    assert.equal(isCalendarEvent({ ...event, attendees: null, reminder_minutes: null }), true);
    assert.equal(isCalendarEvent({ ...event, status: 'TENTATIVE' }), false);
    assert.equal(isCalendarEvent({ ...event, attendees: [{ name: 'Mali' }] }), false);
    const attendees = [{ name: 'Mali', response: 'MAYBE' }];
    assert.equal(isCalendarEvent({ ...event, attendees }), false);
    assert.equal(isCalendarEvent({ ...event, reminder_minutes: ['10'] }), false);
});

test('a change of a series has every field, a known scope and moments to count days from', () => {
    const { id, title, ...columns } = event;
    const draft = { ...columns, title_th: title.th, title_en: title.en };
    assertEveryField(isEventWriteDTO, draft);
    const shown = {
        original_starts_at: null,
        starts_at: '2027-01-04T09:00',
        ends_at: '2027-01-04T10:00',
        recurrence_rule: null,
    };
    assertEveryField(isSeriesRemoval, { scope: 'this', shown });
    assertEveryField(isSeriesChangeDTO, { scope: 'all', shown, draft });
    assert.equal(isSeriesRemoval({ scope: 'some', shown }), false);
    assert.equal(isSeriesRemoval({ scope: 'this', shown: { ...shown, starts_at: id } }), false);
    assert.equal(isSeriesRefusal({ code: 'EVENT_CHANGED' }), true);
    assert.equal(isSeriesRefusal({ code: 'NOT_SIGNED' }), false);
});
