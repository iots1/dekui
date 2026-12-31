import assert from 'node:assert/strict';
import { test } from 'node:test';

import { RESERVATIONS_PERMISSIONS } from '../reservations/domain/constants/permissions.constants.ts';
import { offeredStayActions } from '../reservations/presenter/offered-stay-actions.util.ts';

const all = (): boolean => true;

test('a stay offers what its status still allows', () => {
    assert.deepEqual(offeredStayActions('BOOKED', all), [
        'check-in',
        'move',
        'change-departure',
        'cancel',
    ]);
    assert.deepEqual(offeredStayActions('CHECKED_IN', all), ['check-out', 'change-departure']);
    assert.deepEqual(offeredStayActions('CHECKED_OUT', all), []);
    assert.deepEqual(offeredStayActions('CANCELLED', all), []);
});

test('an action is left out for who lacks its permission', () => {
    const holds =
        (...granted: string[]) =>
        (permission: string): boolean =>
            granted.includes(permission);
    assert.deepEqual(offeredStayActions('BOOKED', holds(RESERVATIONS_PERMISSIONS.checkIn)), [
        'check-in',
    ]);
    assert.deepEqual(offeredStayActions('BOOKED', holds(RESERVATIONS_PERMISSIONS.reschedule)), [
        'move',
        'change-departure',
    ]);
    assert.deepEqual(offeredStayActions('CHECKED_IN', holds(RESERVATIONS_PERMISSIONS.checkIn)), []);
});
