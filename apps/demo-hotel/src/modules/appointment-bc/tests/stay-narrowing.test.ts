/** A list opened from an address that names a guest or a room, known or not. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IGuest } from '../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { IRoom } from '../../property-bc/rooms/domain/interfaces/room.interface.ts';
import { narrowingOf } from '../reservations/presenter/stay-narrowing.util.ts';

const hana: IGuest = {
    id: 'g1',
    name: { th: 'ฮานะ', en: 'Hana' },
    phone: '1',
    email: null,
    address: null,
};
const room: IRoom = {
    id: 'r1',
    number: '101',
    floor: 1,
    type_code: 'SINGLE',
    type: { th: 'เตียงเดี่ยว', en: 'Single' },
    rate: 1200,
    status: 'READY',
};
const data = { guests: new Map([[hana.id, hana]]), rooms: new Map([[room.id, room]]) };

test('a known guest or room is named, and starts a new reservation', () => {
    const ofGuest = narrowingOf({ guest: 'g1', room: undefined }, data);
    assert.match(ofGuest.title ?? '', /ฮานะ|Hana/);
    assert.deepEqual([ofGuest.isMissing, ofGuest.request], [false, { guest_id: 'g1' }]);
    const ofRoom = narrowingOf({ guest: undefined, room: 'r1' }, data);
    assert.match(ofRoom.title ?? '', /101/);
    assert.deepEqual([ofRoom.isMissing, ofRoom.request], [false, { room_id: 'r1' }]);
});

test('a guest or a room that is not there is said, and starts nothing', () => {
    for (const asked of [
        { guest: 'nobody', room: undefined },
        { guest: undefined, room: 'nowhere' },
    ]) {
        const { title, isMissing, request } = narrowingOf(asked, data);
        assert.notEqual(title, null);
        assert.deepEqual([isMissing, request], [true, {}]);
    }
});

test('nothing is said, nor missed, of the list of everybody or before the page is read', () => {
    const nothing = { title: null, isMissing: false, request: {} };
    assert.deepEqual(narrowingOf({ guest: undefined, room: undefined }, data), nothing);
    assert.deepEqual(narrowingOf({ guest: 'g1', room: undefined }, null), nothing);
});
