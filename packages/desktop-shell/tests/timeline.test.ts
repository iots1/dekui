import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ITimelineSpan } from '../src/widgets/interfaces/timeline-span.interface.ts';
import {
    changed,
    covers,
    overlaps,
    placementOf,
    selectionOf,
    startShowing,
} from '../src/widgets/timeline.util.ts';

const stay: ITimelineSpan = { rowId: 'b', from: '2027-01-30', to: '2027-02-02' };
const ROWS = ['a', 'b', 'c'];

test('the day a span ends on is free for the next one', () => {
    assert.equal(covers(stay, 'b', '2027-02-01'), true);
    assert.equal(covers(stay, 'b', '2027-02-02'), false);
    assert.equal(overlaps(stay, { rowId: 'b', from: '2027-02-02', to: '2027-02-03' }), false);
    assert.equal(overlaps(stay, { rowId: 'b', from: '2027-02-01', to: '2027-02-03' }), true);
    assert.equal(overlaps(stay, { rowId: 'a', from: '2027-02-01', to: '2027-02-03' }), false);
});

test('a selection includes both ends, in either direction', () => {
    const span = { rowId: 'a', from: '2027-03-01', to: '2027-03-04' };
    assert.deepEqual(selectionOf('a', '2027-03-01', '2027-03-03'), span);
    assert.deepEqual(selectionOf('a', '2027-03-03', '2027-03-01'), span);
});

test('a span is placed among the columns, cut at the edges', () => {
    assert.deepEqual(placementOf(stay, '2027-01-29', 7), {
        column: 1,
        length: 3,
        startsBefore: false,
        endsAfter: false,
    });
    assert.deepEqual(placementOf(stay, '2027-01-31', 1), {
        column: 0,
        length: 1,
        startsBefore: true,
        endsAfter: true,
    });
    assert.equal(placementOf(stay, '2027-02-02', 7), null);
    assert.equal(placementOf(stay, '2027-01-23', 7), null);
});

test('the days shown move only as far as they must', () => {
    assert.equal(startShowing('2027-01-10', '2027-01-08', 7), '2027-01-08');
    assert.equal(startShowing('2027-01-07', '2027-01-08', 7), '2027-01-07');
    assert.equal(startShowing('2027-01-15', '2027-01-08', 7), '2027-01-09');
});

test('arrows move a span, or change where it ends, keeping a day', () => {
    assert.deepEqual(changed(stay, { direction: 'right', kind: 'move', step: 7 }, ROWS), {
        rowId: 'b',
        from: '2027-02-06',
        to: '2027-02-09',
    });
    assert.equal(changed(stay, { direction: 'down', kind: 'move', step: 1 }, ROWS).rowId, 'c');
    assert.equal(changed(stay, { direction: 'up', kind: 'resize', step: 1 }, ROWS), stay);
    const last = { ...stay, rowId: 'c' };
    assert.equal(changed(last, { direction: 'down', kind: 'move', step: 1 }, ROWS), last);
    assert.equal(
        changed(stay, { direction: 'left', kind: 'resize', step: 7 }, ROWS).to,
        '2027-01-31',
    );
});
