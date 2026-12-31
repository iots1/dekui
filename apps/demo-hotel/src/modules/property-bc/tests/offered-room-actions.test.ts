import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ROOMS_PERMISSIONS } from '../rooms/domain/constants/permissions.constants.ts';
import type { IRoomToday } from '../rooms/domain/interfaces/room-today.interface.ts';
import type { RoomStatus } from '../rooms/domain/types/room-status.type.ts';
import type { StayPhase } from '../rooms/domain/types/stay-phase.type.ts';
import { offeredRoomActions } from '../rooms/presenter/offered-room-actions.util.ts';

const desk = { checkIn: 'desk:in', checkOut: 'desk:out', staysPage: 'desk:stays' };

const entry = (status: RoomStatus, stay: StayPhase | null): Pick<IRoomToday, 'room' | 'stay'> => ({
    room: {
        id: 'r1',
        number: '101',
        floor: 1,
        type_code: 'SINGLE',
        type: { th: 'เตียงเดี่ยว', en: 'Single' },
        rate: 1200,
        status,
    },
    stay,
});

test('a room offers what its state allows', () => {
    const all = (): boolean => true;
    assert.deepEqual(offeredRoomActions(entry('READY', 'DUE'), desk, all), [
        'check-in',
        'mark-for-cleaning',
        'stays',
    ]);
    assert.deepEqual(offeredRoomActions(entry('CLEANING', null), desk, all), [
        'mark-ready',
        'close-for-maintenance',
        'stays',
    ]);
});

test('who only looks after rooms is offered their status, and nothing of the stays', () => {
    const own: string[] = [
        ROOMS_PERMISSIONS.markReady,
        ROOMS_PERMISSIONS.markForCleaning,
        ROOMS_PERMISSIONS.closeForMaintenance,
    ];
    const isAllowed = (permission: string): boolean => own.includes(permission);
    assert.deepEqual(offeredRoomActions(entry('CLEANING', 'IN_HOUSE'), desk, isAllowed), [
        'mark-ready',
    ]);
    assert.deepEqual(offeredRoomActions(entry('READY', 'DUE'), desk, isAllowed), [
        'mark-for-cleaning',
    ]);
});
