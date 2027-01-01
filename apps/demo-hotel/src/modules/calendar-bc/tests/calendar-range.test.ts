/** The question for the events of some days answers what reading every event answered. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, ApiClient } from '@dekui/desktop-shell';
import { createMockFetch } from '@dekui/desktop-shell/mock';

import type { IOccurrence } from '../calendar/domain/interfaces/occurrence.interface.ts';
import type { ICalendarEvent } from '../calendar/domain/models/calendar-event.model.ts';
import {
    longestOf,
    missingSeriesIds,
    onceEach,
} from '../calendar/domain/usecases/range.usecase.ts';
import { occurrencesOf } from '../calendar/domain/usecases/recurrence.usecase.ts';
import { seriesIdOf, shownOf } from '../calendar/domain/usecases/series.usecase.ts';
import { EventRepository } from '../calendar/infrastructure/repositories/event.repository.ts';
import { mockResources } from '../mock/index.ts';

const event = (
    id: string,
    starts_at: string,
    ends_at: string,
    more: Partial<ICalendarEvent> = {},
): ICalendarEvent => ({
    id,
    calendar_id: 'work',
    title: { th: id, en: id },
    description: null,
    location: null,
    room_id: null,
    is_all_day: false,
    starts_at,
    ends_at,
    recurrence_rule: null,
    recurring_event_id: null,
    original_starts_at: null,
    status: 'CONFIRMED',
    attendees: [],
    reminder_minutes: [],
    ...more,
});

/** A change of one occurrence of a series. */
const standIn = (
    id: string,
    of: string,
    original_starts_at: string,
    starts_at: string,
    ends_at: string,
    more: Partial<ICalendarEvent> = {},
): ICalendarEvent =>
    event(id, starts_at, ends_at, { recurring_event_id: of, original_starts_at, ...more });

const rule = (recurrence_rule: string): Partial<ICalendarEvent> => ({ recurrence_rule });

const EVENTS: ICalendarEvent[] = [
    event('before', '2027-03-01T09:00', '2027-03-01T10:00'),
    event('inside', '2027-03-10T09:00', '2027-03-10T10:00'),
    event('long', '2027-02-20T00:00', '2027-04-02T00:00', { is_all_day: true }),
    event('to-midnight', '2027-03-09T23:00', '2027-03-10T00:00'),
    event('after', '2027-04-20T09:00', '2027-04-20T10:00'),

    // Begun long ago, and still going.
    event('old', '2020-01-06T08:00', '2020-01-06T09:00', rule('FREQ=WEEKLY')),
    // Ended long ago.
    event('over', '2020-01-06T08:00', '2020-01-06T09:00', rule('FREQ=DAILY;COUNT=3')),
    // Three days at a time: one that begins before the days reaches into them.
    event('retreat', '2027-01-01T09:00', '2027-01-04T09:00', rule('FREQ=WEEKLY;INTERVAL=2')),
    // Its occurrence that begins on the 24th of March, moved far away, and another one cancelled.
    standIn('moved-out', 'retreat', '2027-03-26T09:00', '2027-05-01T09:00', '2027-05-01T10:00'),
    standIn('off', 'retreat', '2027-03-12T09:00', '2027-03-12T09:00', '2027-03-15T09:00', {
        status: 'CANCELLED',
    }),

    // A series that begins in April, its first occurrence moved to March.
    event('later', '2027-04-05T14:00', '2027-04-05T15:00', rule('FREQ=WEEKLY')),
    standIn('brought', 'later', '2027-04-05T14:00', '2027-03-08T14:00', '2027-03-08T15:00'),

    // A stand-in that names no start of the occurrence it replaces: it takes nothing away.
    event('unplaced', '2027-03-10T13:00', '2027-03-10T14:00', { recurring_event_id: 'old' }),

    // Its series is gone.
    standIn('orphan', 'nobody', '2027-03-10T09:00', '2027-03-10T11:00', '2027-03-10T12:00'),

    // A rule nobody can read: it happens once, at its own start.
    event('odd', '2027-03-11T09:00', '2027-03-11T10:00', rule('FREQ=SOMETIMES')),
    event('odd-long-ago', '2026-01-01T09:00', '2026-01-01T10:00', rule('FREQ=SOMETIMES')),
    event('odd-spanning', '2027-02-27T09:00', '2027-03-20T10:00', rule('nonsense')),
    event('odd-later', '2027-04-07T09:00', '2027-04-07T10:00', rule('FREQ=SOMETIMES')),
    standIn('odd-brought', 'odd-later', '2027-04-07T09:00', '2027-03-09T09:00', '2027-03-09T10:00'),
];

function service(events: ICalendarEvent[]): EventRepository {
    const rows = events.map(({ title, ...rest }) => ({
        ...rest,
        title_th: title.th,
        title_en: title.en,
    }));
    const saved = new Map<string, string>();
    const storage = {
        getItem: (key: string): string | null => saved.get(key) ?? null,
        setItem: (key: string, value: string): void => {
            saved.set(key, value);
        },
    };
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> => Promise.resolve(resource.type === 'events' ? rows : []),
    }));
    const fetch = createMockFetch({ resources, storage, prefix: '', basePath: '/api' });
    return new EventRepository({ api: new ApiClient({ baseUrl: '/api', fetch }) });
}

/** The order of the rows is not the order of the screen. */
const byKey = (occurrences: IOccurrence[]): IOccurrence[] =>
    [...occurrences].sort((a, b) =>
        `${a.key} ${a.event.id}`.localeCompare(`${b.key} ${b.event.id}`),
    );

test('the question for some days gives the occurrences that every row gives', async () => {
    const events = service(EVENTS);
    const all = await events.findAll();
    for (const length of [1, 7, 42]) {
        for (let from = '2027-02-15'; from < '2027-05-10'; from = addDays(from, 3)) {
            const to = addDays(from, length);
            const asked = await events.findBetween(from, to);
            assert.equal(new Set(asked.map(({ id }) => id)).size, asked.length, `${from} ${to}`);
            assert.deepEqual(
                byKey(occurrencesOf(asked, from, to)),
                byKey(occurrencesOf(all, from, to)),
                `${from} ${to}`,
            );
        }
    }
});

const idsBetween = async (from: string, to: string): Promise<string[]> => {
    const asked = await service(EVENTS).findBetween(from, to);
    return asked.map(({ id }) => id).sort();
};

const shownBetween = async (from: string, to: string): Promise<string[]> => {
    const asked = await service(EVENTS).findBetween(from, to);
    return occurrencesOf(asked, from, to).map(({ event: shown }) => shown.id);
};

test('an event whose rule cannot be read is on the days its own times are on, and no other', async () => {
    assert.ok((await shownBetween('2027-03-11', '2027-03-12')).includes('odd'));
    assert.ok((await shownBetween('2027-03-19', '2027-03-20')).includes('odd-spanning'));
    const week = await shownBetween('2027-03-22', '2027-03-29');
    for (const id of ['odd', 'odd-long-ago', 'odd-spanning', 'odd-later']) {
        assert.ok(!week.includes(id), id);
    }
});

test('every rule that has begun is asked for, readable or not, and none that begins later', async () => {
    const ids = await idsBetween('2027-03-22', '2027-03-29');
    for (const id of ['old', 'over', 'retreat', 'odd', 'odd-long-ago', 'odd-spanning']) {
        assert.ok(ids.includes(id), id);
    }
    assert.ok(!ids.includes('later'));
    assert.ok(!ids.includes('odd-later'));
    assert.ok(!ids.includes('before'));
    assert.ok(!ids.includes('after'));
});

test('a stand-in brings its series with it, and one moved away comes for what it replaces', async () => {
    // The series begin in April; their stand-ins are in March.
    const march = await idsBetween('2027-03-08', '2027-03-10');
    for (const id of ['brought', 'later', 'odd-brought', 'odd-later']) {
        assert.ok(march.includes(id), id);
    }
    // The retreat of the 26th was moved to May: on the 27th nothing of it is left.
    assert.ok((await idsBetween('2027-03-27', '2027-03-28')).includes('moved-out'));
    // The same for a rule that cannot be read: its one day brings what stands in for it.
    assert.ok((await idsBetween('2027-04-07', '2027-04-08')).includes('odd-brought'));
    assert.ok(!(await shownBetween('2027-03-27', '2027-03-28')).includes('retreat'));
});

test('a stand-in with no original start is asked for by the days it is on, and only those', async () => {
    assert.ok((await shownBetween('2027-03-10', '2027-03-11')).includes('unplaced'));
    assert.ok(!(await idsBetween('2027-03-22', '2027-03-29')).includes('unplaced'));
});

test('deleting a whole series leaves no stand-in on days that were not read', async () => {
    const events = service(EVENTS);
    // Only the first days of the series are read: its stand-ins are weeks later.
    const read = await events.findBetween('2027-02-12', '2027-02-13');
    const target = occurrencesOf(read, '2027-02-12', '2027-02-13').find(
        ({ event: shown }) => shown.id === 'retreat',
    );
    assert.ok(target !== undefined);
    assert.ok(!read.some(({ id }) => id === 'moved-out'));
    const removal = { scope: 'all' as const, shown: shownOf(target) };
    await events.removeOccurrence(seriesIdOf(target), removal);
    const left = (await events.findAll()).map(({ id }) => id);
    for (const id of ['retreat', 'moved-out', 'off']) assert.ok(!left.includes(id), id);
});

test('what a stand-in needs is worked out from the rows', () => {
    assert.equal(longestOf([]), 0);
    assert.equal(longestOf(EVENTS.filter(({ id }) => id === 'retreat')), 3 * 24 * 60);
    assert.deepEqual(missingSeriesIds(EVENTS.filter(({ id }) => id === 'brought')), ['later']);
    assert.deepEqual(missingSeriesIds(EVENTS), ['nobody']);
    const [first] = EVENTS;
    assert.ok(first !== undefined);
    assert.deepEqual(onceEach([first, first]), [first]);
});
