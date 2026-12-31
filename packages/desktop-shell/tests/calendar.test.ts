import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    addMinutes,
    addMonths,
    atOf,
    columnsOf,
    daysOf,
    isBanner,
    lanesOf,
    lengthened,
    minutesBetween,
    minutesNow,
    monthWeeks,
    rangeOf,
    weekStart,
} from '../src/widgets/calendar.util.ts';
import type { ICalendarRange } from '../src/widgets/interfaces/calendar-range.interface.ts';

const timed = (start: string, end: string): ICalendarRange => ({ start, end, isAllDay: false });
const whole = (start: string, end: string): ICalendarRange => ({
    start: atOf(start),
    end: atOf(end),
    isAllDay: true,
});

test('moments run over midnight, months and years', () => {
    assert.equal(addMinutes('2027-01-31T23:30', 60), '2027-02-01T00:30');
    assert.equal(addMinutes('2027-01-01T00:00', -30), '2026-12-31T23:30');
    assert.equal(minutesBetween('2027-01-01T23:00', '2027-01-03T01:00'), 26 * 60);
});

test('a week starts on Sunday, and a month is shown in whole weeks', () => {
    assert.equal(weekStart('2027-01-01'), '2026-12-27');
    const weeks = monthWeeks('2027-01-15');
    assert.equal(weeks.length, 6);
    assert.equal(weeks[0]?.[0], '2026-12-27');
    assert.equal(weeks.at(-1)?.[6], '2027-02-06');
    assert.equal(monthWeeks('2026-02-10').length, 4);
});

test('a month after 31 January is the end of February', () => {
    assert.equal(addMonths('2027-01-31', 1), '2027-02-28');
    assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
    assert.equal(addMonths('2027-01-15', -1), '2026-12-15');
});

test('an end at midnight leaves that day free', () => {
    assert.deepEqual(daysOf(whole('2027-01-04', '2027-01-06')), {
        first: '2027-01-04',
        last: '2027-01-05',
    });
    assert.deepEqual(daysOf(timed('2027-01-04T22:00', '2027-01-05T02:00')), {
        first: '2027-01-04',
        last: '2027-01-05',
    });
});

test('a day or longer is drawn across the days', () => {
    assert.equal(isBanner(timed('2027-01-04T22:00', '2027-01-05T02:00')), false);
    assert.equal(isBanner(timed('2027-01-04T09:00', '2027-01-05T09:00')), true);
    assert.equal(isBanner(whole('2027-01-04', '2027-01-05')), true);
});

test('what crosses takes separate lanes, and a freed lane is used again', () => {
    const items = [
        whole('2027-01-03', '2027-01-06'),
        whole('2027-01-05', '2027-01-07'),
        whole('2027-01-08', '2027-01-20'),
        whole('2027-02-01', '2027-02-02'),
    ];
    assert.deepEqual(
        lanesOf(items, '2027-01-03', 7).map(({ column, length, lane, endsAfter }) => [
            column,
            length,
            lane,
            endsAfter,
        ]),
        [
            [0, 3, 0, false],
            [2, 2, 1, false],
            [5, 2, 0, true],
        ],
    );
});

test('hours that cross stand side by side, and only they narrow each other', () => {
    const day = '2027-01-04';
    const items = [
        timed(`${day}T09:00`, `${day}T11:00`),
        timed(`${day}T10:00`, `${day}T10:30`),
        timed(`${day}T11:00`, `${day}T12:00`),
        timed('2027-01-03T23:00', `${day}T00:10`),
    ];
    assert.deepEqual(
        columnsOf(items, day).map(({ top, bottom, column, columns }) => [
            top,
            bottom,
            column,
            columns,
        ]),
        [
            [0, 30, 0, 1],
            [540, 660, 0, 2],
            [600, 630, 1, 2],
            [660, 720, 0, 1],
        ],
    );
});

test('an entry is as wide as it can be, with its words clear of what lies over it', () => {
    const day = '2027-01-04';
    const widths = (
        ...hours: [string, string][]
    ): [column: number, span: number, clear: number][] =>
        columnsOf(
            hours.map(([start, end]) => timed(`${day}T${start}`, `${day}T${end}`)),
            day,
        ).map(({ column, span, clear }) => [column, span, clear]);

    // Alone; then side by side, where the second starts too soon to leave room for the words.
    assert.deepEqual(widths(['09:00', '10:00']), [[0, 1, 60]]);
    assert.deepEqual(widths(['09:00', '11:00'], ['09:30', '10:00']), [
        [0, 1, 120],
        [1, 1, 30],
    ]);
    // The second starts an hour later: the first goes on beneath it.
    assert.deepEqual(widths(['07:00', '09:00'], ['08:30', '08:45']), [
        [0, 2, 90],
        [1, 1, 30],
    ]);
    // Three columns, for the hours at nine. The last entry meets only the first, and takes the rest.
    assert.deepEqual(
        widths(['09:00', '12:00'], ['09:00', '10:00'], ['09:00', '10:00'], ['11:00', '12:00']),
        [
            [0, 1, 180],
            [1, 1, 60],
            [2, 1, 60],
            [1, 2, 60],
        ],
    );
});

test('a selection includes both ends, in either direction', () => {
    assert.deepEqual(
        rangeOf('2027-01-04T10:00', '2027-01-04T09:00', false),
        timed('2027-01-04T09:00', '2027-01-04T10:30'),
    );
    assert.deepEqual(
        rangeOf(atOf('2027-01-04'), atOf('2027-01-06'), true),
        whole('2027-01-04', '2027-01-07'),
    );
});

test('shortening stops at one slot, or one day', () => {
    assert.equal(
        lengthened(timed('2027-01-04T09:00', '2027-01-04T10:00'), -240).end,
        '2027-01-04T09:30',
    );
    assert.equal(lengthened(whole('2027-01-04', '2027-01-06'), -5 * 1440).end, '2027-01-05T00:00');
});

test('the line of the present stands on the clock of the user', () => {
    assert.equal(minutesNow(new Date(2027, 0, 1, 0, 0)), 0);
    assert.equal(minutesNow(new Date(2027, 0, 1, 14, 35)), 14 * 60 + 35);
});
