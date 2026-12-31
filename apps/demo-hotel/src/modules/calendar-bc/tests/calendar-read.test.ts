/** What the calendar reads as the days on screen change, and which answer it shows. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IReservation } from '../../appointment-bc/reservations/domain/interfaces/reservation.interface.ts';
import { readCalendarData } from '../calendar/presenter/calendar-read.util.ts';
import type { IDays } from '../calendar/presenter/interfaces/days.interface.ts';
import { covers, createRangeReader } from '../calendar/presenter/range-reader.util.ts';

const march: IDays = { from: '2027-03-01', to: '2027-04-01' };
const april: IDays = { from: '2027-04-01', to: '2027-05-01' };

/** A reader over a server that answers when the test says so. */
function setUp(): {
    reader: ReturnType<typeof createRangeReader<string>>;
    asked: { days: IDays; answer: (text: string) => void; fail: () => void }[];
    log: string[];
} {
    const asked: { days: IDays; answer: (text: string) => void; fail: () => void }[] = [];
    const log: string[] = [];
    const reader = createRangeReader<string>({
        read: (days) =>
            new Promise((resolve, reject) => {
                const fail = (): void => {
                    reject(new Error('no answer'));
                };
                asked.push({ days, answer: resolve, fail });
            }),
        show: (answer, days) => log.push(`${answer} ${days.from}`),
        onError: () => log.push('failed'),
    });
    return { reader, asked, log };
}

test('the days are read once, however often the calendar draws them', async () => {
    const { reader, asked, log } = setUp();
    reader.ask(march);
    reader.ask({ ...march });
    assert.equal(asked.length, 1);
    asked[0]?.answer('march');
    await reader.settled();
    reader.ask(march);
    assert.equal(asked.length, 1);
    assert.deepEqual(log, ['march 2027-03-01']);

    reader.forget();
    reader.ask(march);
    assert.equal(asked.length, 2);
});

test('an answer that comes after a newer question is dropped', async () => {
    const { reader, asked, log } = setUp();
    reader.ask(march);
    const first = reader.settled();
    reader.ask(april);
    asked[1]?.answer('april');
    asked[0]?.answer('march');
    await Promise.all([first, reader.settled()]);
    assert.deepEqual(log, ['april 2027-04-01']);
});

test('days that could not be read are asked for again', async () => {
    const { reader, asked, log } = setUp();
    reader.ask(march);
    asked[0]?.fail();
    await reader.settled();
    reader.ask(march);
    assert.equal(asked.length, 2);
    assert.deepEqual(log, ['failed']);
});

test('only days that were read in full are drawn from what was read', () => {
    assert.equal(covers(march, march), true);
    assert.equal(covers(march, { from: '2027-03-07', to: '2027-03-14' }), true);
    assert.equal(covers(march, { from: '2027-03-29', to: '2027-04-05' }), false);
    assert.equal(covers(march, { from: '2027-02-28', to: '2027-03-07' }), false);
    assert.equal(covers(march, april), false);
});

test('the calendar reads the stays of its days, and only the guests those name', async () => {
    const asked: unknown[] = [];
    const stay: IReservation = {
        id: 's1',
        guest_id: 'g1',
        room_id: 'r1',
        arrival_date: '2027-03-02',
        departure_date: '2027-03-04',
        status: 'BOOKED',
    };
    const data = await readCalendarData(march, {
        calendarLists: { findAll: () => Promise.resolve([]) },
        calendar: {
            findBetween: (from, to) => {
                asked.push(['events', from, to]);
                return Promise.resolve([]);
            },
        },
        reservations: {
            findOverlapping: (from, to) => {
                asked.push(['stays', from, to]);
                return Promise.resolve([stay]);
            },
        },
        guests: {
            findNamesByIds: (ids) => {
                asked.push(['guests', ids]);
                return Promise.resolve([]);
            },
        },
        rooms: { findAll: () => Promise.resolve([]) },
    });
    assert.deepEqual(data.stays, [stay]);
    assert.deepEqual(asked, [
        ['events', '2027-03-01', '2027-04-01'],
        ['stays', '2027-03-01', '2027-04-01'],
        ['guests', ['g1']],
    ]);
});
