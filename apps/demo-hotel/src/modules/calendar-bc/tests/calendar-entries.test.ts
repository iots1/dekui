import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IReservation } from '../../appointment-bc/reservations/domain/interfaces/reservation.interface.ts';
import type { ICalendarEvent } from '../calendar/domain/interfaces/calendar-event.interface.ts';
import type { ICalendarInfo } from '../calendar/domain/interfaces/calendar-info.interface.ts';
import {
    calendarEntriesOf,
    calendarItemsOf,
    searchOptionsOf,
    searchPickOf,
} from '../calendar/presenter/calendar-entries.util.ts';
import type { ICalendarPageData } from '../calendar/presenter/interfaces/calendar-page-data.interface.ts';

const calendar = (id: string, more: Partial<ICalendarInfo> = {}): ICalendarInfo => ({
    id,
    code: id.toUpperCase(),
    name: { th: id, en: id },
    color: 'blue',
    is_visible: true,
    ...more,
});

const event = (id: string, more: Partial<ICalendarEvent> = {}): ICalendarEvent => ({
    id,
    calendar_id: 'work',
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
    attendees: [],
    reminder_minutes: [],
    ...more,
});

const stay = (id: string, more: Partial<IReservation> = {}): IReservation => ({
    id,
    guest_id: 'guest-1',
    room_id: 'room-1',
    arrival_date: '2027-01-04',
    departure_date: '2027-01-06',
    status: 'BOOKED',
    ...more,
});

const page = (more: Partial<ICalendarPageData> = {}): ICalendarPageData => ({
    calendars: [calendar('work'), calendar('stays', { color: 'green' })],
    events: [],
    stays: [],
    guests: [
        {
            id: 'guest-1',
            name: { th: 'สมชาย', en: 'Somchai' },
            phone: '0810000000',
            email: null,
            address: null,
        },
    ],
    rooms: [
        {
            id: 'room-1',
            number: '101',
            floor: 1,
            type_code: 'SINGLE',
            type: { th: 'ห้องเดี่ยว', en: 'Single' },
            rate: 900,
            status: 'READY',
        },
    ],
    ...more,
});

test('calendar: an entry says where its event is, and fades when nobody comes', () => {
    const data = page({
        events: [
            event('lobby', {
                location: 'Lobby',
                room_id: 'room-1',
                attendees: [{ name: 'Ann', response: 'DECLINED' }],
            }),
        ],
    });
    const { entries, occurrencesByEntryId } = calendarEntriesOf(data, '2027-01-04', '2027-01-05');
    assert.equal(entries.length, 1);
    assert.equal(entries[0]?.detail, 'Lobby · Room 101');
    assert.equal(entries[0].isFaded, true);
    assert.equal(occurrencesByEntryId.get(entries[0].id)?.event.id, 'lobby');
});

test('calendar: what a hidden calendar holds is not shown', () => {
    const data = page({
        calendars: [calendar('work', { is_visible: false })],
        events: [event('hidden')],
        stays: [stay('unshown')],
    });
    assert.deepEqual(calendarEntriesOf(data, '2027-01-04', '2027-01-05').entries, []);
});

test('calendar: the stays of those days are entries of the stays calendar, but not cancelled', () => {
    const data = page({
        stays: [
            stay('booked'),
            stay('cancelled', { status: 'CANCELLED' }),
            stay('gone', { arrival_date: '2027-01-01', departure_date: '2027-01-04' }),
        ],
    });
    const { entries, staysByEntryId } = calendarEntriesOf(data, '2027-01-04', '2027-01-05');
    assert.deepEqual(
        entries.map(({ id, title, color }) => ({ id, title, color })),
        [{ id: 'stay:booked', title: 'Room 101 · Somchai', color: 'green' }],
    );
    assert.equal(staysByEntryId.get('stay:booked')?.id, 'booked');
});

test('calendar: the list of calendars says which are shown', () => {
    assert.deepEqual(calendarItemsOf([calendar('work', { is_visible: false })]), [
        { id: 'work', name: 'work', color: 'blue', isVisible: false },
    ]);
});

test('calendar: what is picked in the search leads to the day and the entry of the event', () => {
    const events = [event('weekly', { recurrence_rule: 'FREQ=WEEKLY' })];
    const [option] = searchOptionsOf(events, '', '2027-01-05');
    assert.ok(option !== undefined);
    const { day, entryId } = searchPickOf(events, String(option.id));
    assert.equal(day, '2027-01-11');
    const data = page({ events });
    const [entry] = calendarEntriesOf(data, day, '2027-01-12').entries;
    assert.equal(entryId, entry?.id);
});
