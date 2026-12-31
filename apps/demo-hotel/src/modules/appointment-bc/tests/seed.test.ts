import assert from 'node:assert/strict';
import { test } from 'node:test';

import { onToday } from '../mock/seed.util.ts';

const TODAY = '2027-03-10';

test('sample stays move with today', () => {
    const [row] = onToday([{ id: 'x', arrival_offset: -1, nights: 3 }], TODAY);
    assert.deepEqual(row, { id: 'x', arrival_date: '2027-03-09', departure_date: '2027-03-12' });
});
