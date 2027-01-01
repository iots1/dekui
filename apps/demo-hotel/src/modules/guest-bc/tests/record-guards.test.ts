import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isGuestName } from '../guests/domain/models/guest-name.model.ts';
import { isGuest } from '../guests/domain/models/guest.model.ts';

const guest = {
    id: 'g1',
    name: { th: 'ฮานะ', en: 'Hana' },
    phone: '088',
    email: null,
    address: null,
};

test('a guest has every field, the name in two languages', () => {
    assert.equal(isGuest(guest), true);
    for (const field of Object.keys(guest)) {
        const without = Object.fromEntries(Object.entries(guest).filter(([key]) => key !== field));
        assert.equal(isGuest(without), false, field);
    }
    assert.equal(isGuest({ ...guest, name: 'Hana' }), false);
    assert.equal(isGuest({ ...guest, name: { th: 'ฮานะ' } }), false);
    assert.equal(isGuest({ ...guest, phone: null }), false);
});

test('a name is what every reader of guests is given, and is no whole guest', () => {
    const named = { id: guest.id, name: guest.name };
    assert.equal(isGuestName(named), true);
    for (const field of Object.keys(named)) {
        const without = Object.fromEntries(Object.entries(named).filter(([key]) => key !== field));
        assert.equal(isGuestName(without), false, field);
    }
    assert.equal(isGuestName({ ...named, name: 'Hana' }), false);
    // Who may open the Guests page is given the rest too.
    assert.equal(isGuestName(guest), true);
    assert.equal(isGuest(named), false);
});
