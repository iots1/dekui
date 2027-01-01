import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isDeskRefusal } from '../rooms/domain/desk-refusal-guard.util.ts';
import { isRoom } from '../rooms/domain/models/room.model.ts';
import { deskFailureTextOf } from '../rooms/presenter/desk-refusal.util.ts';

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

test('a refusal of the desk has a known code, and the room where its words name it', () => {
    assert.equal(isDeskRefusal({ code: 'NOT_CHECKED_IN' }), true);
    assert.equal(isDeskRefusal({ code: 'ROOM_NOT_READY', room: '101' }), true);
    assert.equal(isDeskRefusal({ code: 'ROOM_NOT_READY' }), false);
    assert.equal(isDeskRefusal({ code: 'FORBIDDEN' }), false);
    assert.equal(deskFailureTextOf(new Error('The server is away')), 'The server is away');
});
