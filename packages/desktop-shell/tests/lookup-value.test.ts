import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createLookupValue } from '../src/widgets/lookup-value.util.ts';

const hana = { id: 'g1', label: 'Hana' };

test('a lookup that keeps what is typed holds the words', () => {
    const held = createLookupValue(false);
    assert.equal(held.load('Siam Co.'), 'Siam Co.');
    assert.equal(held.valueOf(' Siam '), 'Siam');
    assert.equal(held.valueOf('  '), null);
    assert.equal(held.isUnmatched('Siam'), false);
});

test('a pick-only lookup holds the id of the row picked while its words stand', () => {
    const held = createLookupValue(true);
    assert.equal(held.valueOf('Han'), null);
    assert.equal(held.isUnmatched('Han'), true);
    held.pick(hana);
    assert.equal(held.valueOf('Hana'), 'g1');
    assert.equal(held.isUnmatched('Hana'), false);
    // Typed over: the row picked before is not taken for the new words.
    assert.equal(held.valueOf('Han'), null);
    assert.equal(held.isUnmatched('Han'), true);
    // Nothing typed is not a wrong choice: whether it is required is the form's to say.
    assert.equal(held.valueOf(''), null);
    assert.equal(held.isUnmatched(''), false);
});

test('a loaded value shows the words of its row, and no words for a row that is not given', () => {
    const held = createLookupValue(true, hana);
    assert.equal(held.load('g1'), 'Hana');
    assert.equal(held.valueOf('Hana'), 'g1');
    assert.equal(held.load('g2'), '');
    assert.equal(held.valueOf('Hana'), null);
    assert.equal(createLookupValue(true).load('g1'), '');
});
