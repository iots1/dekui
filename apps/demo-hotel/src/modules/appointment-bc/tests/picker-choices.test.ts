/** A form that picks a guest reads the one it starts with, and no other. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IGuest } from '../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import { readTermsChoices } from '../contracts/presenter/terms-choices.util.ts';
import { readBookingChoices } from '../reservations/presenter/booking-choices.util.ts';

const hana: IGuest = {
    id: 'g1',
    name: { th: 'ฮานะ', en: 'Hana' },
    phone: '1',
    email: null,
    address: null,
};

function guests(asked: string[][]): { findByIds: (ids: string[]) => Promise<IGuest[]> } {
    return {
        findByIds: (ids): Promise<IGuest[]> => {
            asked.push(ids);
            return Promise.resolve([hana].filter(({ id }) => ids.includes(id)));
        },
    };
}

test('the booking form reads the guest it starts with by id', async () => {
    const asked: string[][] = [];
    const reservations = { findHolding: (): Promise<[]> => Promise.resolve([]) };
    const services = { reservations, guests: guests(asked) };
    assert.equal((await readBookingChoices('g1', services)).guest, hana);
    assert.equal((await readBookingChoices(undefined, services)).guest, undefined);
    assert.deepEqual(asked, [['g1'], []]);
});

test('the form of a contract reads its tenant by id, and none for a new one', async () => {
    const asked: string[][] = [];
    const services = {
        guests: guests(asked),
        rooms: { findAll: (): Promise<[]> => Promise.resolve([]) },
    };
    assert.equal((await readTermsChoices('g1', services)).tenant, hana);
    assert.equal((await readTermsChoices(undefined, services)).tenant, undefined);
    assert.deepEqual(asked, [['g1'], []]);
});
