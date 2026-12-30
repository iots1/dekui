import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, ApiClient, createMemoryFiles, createMockFetch } from '@dekui/desktop-shell';

import { mockResources } from '../mock/index.ts';
import { EventService } from '../src/modules/calendar-bc/calendar/api/event.service.ts';
import {
    checkForm,
    draftFromForm,
    formOf,
} from '../src/modules/calendar-bc/calendar/domain/event-form.usecase.ts';
import { draftOf } from '../src/modules/calendar-bc/calendar/domain/event.model.ts';
import type { ICalendarEvent } from '../src/modules/calendar-bc/calendar/domain/interfaces/calendar-event.interface.ts';
import type { IOccurrence } from '../src/modules/calendar-bc/calendar/domain/interfaces/occurrence.interface.ts';
import type { IRule } from '../src/modules/calendar-bc/calendar/domain/interfaces/rule.interface.ts';
import {
    formatRule,
    occurrencesOf,
    parseRule,
    startsOf,
} from '../src/modules/calendar-bc/calendar/domain/recurrence.usecase.ts';
import { dueReminders } from '../src/modules/calendar-bc/calendar/domain/reminder.usecase.ts';
import { findEvents } from '../src/modules/calendar-bc/calendar/domain/search.usecase.ts';
import {
    changeOccurrence,
    removeOccurrence,
} from '../src/modules/calendar-bc/calendar/domain/series.usecase.ts';

const rule = (text: string): IRule => {
    const parsed = parseRule(text);
    assert.ok(parsed !== null, text);
    return parsed;
};

const event = (id: string, more: Partial<ICalendarEvent> = {}): ICalendarEvent => ({
    id,
    calendar_id: 'c',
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

const daily = event('s', { recurrence_rule: 'FREQ=DAILY;COUNT=5' });

const occurrence = (events: ICalendarEvent[], day: string): IOccurrence => {
    const [first] = occurrencesOf(events, day, addDays(day, 1));
    assert.ok(first !== undefined, `nothing on ${day}`);
    return first;
};

test('calendar: a rule reads back as it was written', () => {
    for (const text of [
        'FREQ=DAILY',
        'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270301',
        'FREQ=MONTHLY;COUNT=3',
    ]) {
        assert.equal(formatRule(rule(text)), text);
    }
    assert.equal(parseRule(null), null);
    assert.equal(parseRule('FREQ=HOURLY'), null);
});

test('calendar: weekdays, intervals, a count and an end day shape a series', () => {
    // 2027-01-04 is a Monday.
    assert.deepEqual(
        startsOf(rule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE'), '2027-01-04T09:00', '2027-02-01'),
        ['2027-01-04T09:00', '2027-01-06T09:00', '2027-01-18T09:00', '2027-01-20T09:00'],
    );
    assert.equal(startsOf(rule('FREQ=DAILY;COUNT=3'), '2027-01-04T09:00', '2027-02-01').length, 3);
    assert.equal(
        startsOf(rule('FREQ=DAILY;UNTIL=20270106'), '2027-01-04T09:00', '2027-02-01').length,
        3,
    );
});

test('calendar: a month without the date, and a year without 29 February, are passed over', () => {
    assert.deepEqual(startsOf(rule('FREQ=MONTHLY'), '2027-01-31T00:00', '2027-06-01'), [
        '2027-01-31T00:00',
        '2027-03-31T00:00',
        '2027-05-31T00:00',
    ]);
    assert.deepEqual(startsOf(rule('FREQ=YEARLY'), '2028-02-29T00:00', '2033-01-01'), [
        '2028-02-29T00:00',
        '2032-02-29T00:00',
    ]);
});

test('calendar: a changed occurrence stands in for its own, and a cancelled one is left out', () => {
    const moved = event('m', {
        recurring_event_id: 's',
        original_starts_at: '2027-01-05T09:00',
        starts_at: '2027-01-05T13:00',
        ends_at: '2027-01-05T14:00',
    });
    const gone = event('g', {
        recurring_event_id: 's',
        original_starts_at: '2027-01-06T09:00',
        status: 'CANCELLED',
        starts_at: '2027-01-06T09:00',
        ends_at: '2027-01-06T10:00',
    });
    const found = occurrencesOf([daily, moved, gone], '2027-01-04', '2027-01-08');
    assert.deepEqual(found.map((o) => o.starts_at).sort(), [
        '2027-01-04T09:00',
        '2027-01-05T13:00',
        '2027-01-07T09:00',
    ]);
    assert.equal(found.find((o) => o.event.id === 'm')?.key, 's@2027-01-05T09:00');
    // Without its series there is nothing to stand in for.
    assert.deepEqual(occurrencesOf([moved], '2027-01-04', '2027-01-08'), []);
});

test('calendar: changing one occurrence adds a row, and leaves the series as it is', () => {
    const target = occurrence([daily], '2027-01-05');
    const draft = { ...draftOf(daily), starts_at: '2027-01-05T11:00', ends_at: '2027-01-05T12:00' };
    const changes = changeOccurrence([daily], target, draft, 'this');
    assert.deepEqual([changes.update, changes.remove], [[], []]);
    assert.equal(changes.create[0]?.recurring_event_id, 's');
    assert.equal(changes.create[0].original_starts_at, '2027-01-05T09:00');
    assert.equal(changes.create[0].recurrence_rule, null);
});

test('calendar: this and following ends the old series and starts a new one', () => {
    const target = occurrence([daily], '2027-01-06');
    const draft = { ...draftOf(daily), starts_at: '2027-01-06T11:00', ends_at: '2027-01-06T12:00' };
    const changes = changeOccurrence([daily], target, draft, 'following');
    assert.equal(changes.update[0]?.draft.recurrence_rule, 'FREQ=DAILY;UNTIL=20270105');
    // Two of the five have been.
    assert.equal(changes.create[0]?.recurrence_rule, 'FREQ=DAILY;COUNT=3');
    assert.equal(changes.create[0].starts_at, '2027-01-06T11:00');
});

test('calendar: the whole series moves as far as the occurrence did, its weekdays too', () => {
    const weekly = event('w', { recurrence_rule: 'FREQ=WEEKLY;BYDAY=MO' });
    const single = event('x', {
        recurring_event_id: 'w',
        original_starts_at: '2027-01-18T09:00',
        starts_at: '2027-01-18T10:00',
        ends_at: '2027-01-18T11:00',
    });
    const target = occurrence([weekly, single], '2027-01-11');
    const draft = {
        ...draftOf(weekly),
        starts_at: '2027-01-12T09:00',
        ends_at: '2027-01-12T10:00',
    };
    const changes = changeOccurrence([weekly, single], target, draft, 'all');
    assert.equal(changes.update[0]?.draft.starts_at, '2027-01-05T09:00');
    assert.equal(changes.update[0].draft.recurrence_rule, 'FREQ=WEEKLY;BYDAY=TU');
    assert.deepEqual(changes.remove, ['x']);
});

test('calendar: new words for the whole series keep its single changes', () => {
    const single = event('x', {
        recurring_event_id: 's',
        original_starts_at: '2027-01-05T09:00',
    });
    const target = occurrence([daily, single], '2027-01-04');
    const draft = { ...draftOf(daily), title_th: 'ใหม่' };
    assert.deepEqual(changeOccurrence([daily, single], target, draft, 'all').remove, []);
});

test('calendar: deleting one cancels it, and deleting all takes the single changes too', () => {
    const single = event('x', {
        recurring_event_id: 's',
        original_starts_at: '2027-01-05T09:00',
    });
    const events = [daily, single];
    const target = occurrence(events, '2027-01-06');
    const one = removeOccurrence(events, target, 'this');
    assert.equal(one.create[0]?.status, 'CANCELLED');
    assert.equal(one.create[0].original_starts_at, '2027-01-06T09:00');
    assert.deepEqual(removeOccurrence(events, target, 'all').remove, ['x', 's']);
    const later = removeOccurrence(events, target, 'following');
    assert.equal(later.update[0]?.draft.recurrence_rule, 'FREQ=DAILY;UNTIL=20270105');
    assert.deepEqual(later.remove, []);
});

test('calendar: a reminder is due from its time until the event starts', () => {
    const events = [event('r', { reminder_minutes: [30] })];
    assert.equal(dueReminders(events, '2027-01-04T08:29').length, 0);
    assert.equal(dueReminders(events, '2027-01-04T08:30')[0]?.key, 'r#30');
    assert.equal(dueReminders(events, '2027-01-04T09:00').length, 1);
    assert.equal(dueReminders(events, '2027-01-04T09:01').length, 0);
});

test('calendar: a search looks at the words and the people, and finds the next time', () => {
    const events = [
        event('s', {
            recurrence_rule: 'FREQ=WEEKLY',
            attendees: [{ name: 'Malee', response: 'ACCEPTED' }],
        }),
        event('o', { location: 'Pool', starts_at: '2027-01-02T09:00' }),
    ];
    assert.deepEqual(
        findEvents(events, ' malee ', '2027-01-12').map((f) => f.starts_at),
        ['2027-01-18T09:00'],
    );
    assert.equal(findEvents(events, 'pool', '2027-01-12')[0]?.event.id, 'o');
});

test('calendar: the form shows the last day of a whole day, and writes the midnight after', () => {
    const whole = draftOf(
        event('a', {
            is_all_day: true,
            starts_at: '2027-01-04T00:00',
            ends_at: '2027-01-06T00:00',
        }),
    );
    const form = formOf(whole);
    assert.equal(form.start_date, '2027-01-04');
    assert.equal(form.end_date, '2027-01-05');
    assert.equal(draftFromForm(form).ends_at, '2027-01-06T00:00');
});

test('calendar: the form keeps the answers of those still invited', () => {
    const draft = draftFromForm({ attendees: 'Malee\nNiran, Malee\n\n' }, [
        { name: 'Malee', response: 'ACCEPTED' },
    ]);
    assert.deepEqual(draft.attendees, [
        { name: 'Malee', response: 'ACCEPTED' },
        { name: 'Niran', response: 'NEEDS_ACTION' },
    ]);
});

test('calendar: the end comes after the start, and a weekly series has a day', () => {
    const form = {
        start_date: '2027-01-04',
        start_time: '10:00',
        end_date: '2027-01-04',
        end_time: '09:00',
        repeat: 'WEEKLY' as const,
        interval: 1,
    };
    assert.deepEqual(
        checkForm(form).map((problem) => problem.field),
        ['end_time', 'is_on_1'],
    );
});

const memory = (): Pick<Storage, 'getItem' | 'setItem'> => {
    const map = new Map<string, string>();
    return {
        getItem: (key) => map.get(key) ?? null,
        setItem: (key, value): void => {
            map.set(key, value);
        },
    };
};

test('calendar: a series and its changes are written and read back', async () => {
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> => Promise.resolve([]),
    }));
    const fetch = createMockFetch({
        resources,
        storage: memory(),
        files: createMemoryFiles(),
        prefix: '',
        basePath: '/api',
    });
    const service = new EventService({ api: new ApiClient({ baseUrl: '/api', fetch }) });

    await service.create(draftOf(daily));
    const events = await service.findAll();
    const target = occurrence(events, '2027-01-05');
    await service.apply(removeOccurrence(events, target, 'this'));
    const left = occurrencesOf(await service.findAll(), '2027-01-04', '2027-01-09');
    assert.deepEqual(
        left.map((o) => o.starts_at.slice(8, 10)),
        ['04', '06', '07', '08'],
    );
});
