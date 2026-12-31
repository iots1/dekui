import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isRoom } from '../rooms/domain/room.model.ts';

const room = {
    id: 'r1',
    number: '101',
    floor: 1,
    type_code: 'SINGLE',
    type: { th: 'เตียงเดี่ยว', en: 'Single' },
    rate: 1200,
    status: 'READY',
};

test('a room has every field, a known type and a known status', () => {
    assert.equal(isRoom(room), true);
    for (const field of Object.keys(room)) {
        const without = Object.fromEntries(Object.entries(room).filter(([key]) => key !== field));
        assert.equal(isRoom(without), false, field);
    }
    assert.equal(isRoom({ ...room, status: 'OCCUPIED' }), false);
    assert.equal(isRoom({ ...room, type_code: 'PENTHOUSE' }), false);
    assert.equal(isRoom({ ...room, rate: '1200' }), false);
});
