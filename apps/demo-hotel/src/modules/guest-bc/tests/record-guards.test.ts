import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isGuest } from '../guests/domain/guest.model.ts';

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
