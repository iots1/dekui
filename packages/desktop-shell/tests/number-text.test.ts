import assert from 'node:assert/strict';
import { test } from 'node:test';

import { numberOf } from '../src/widgets/number-text.util.ts';

test('a plain number is read, in Arabic or Thai digits, with spaces around it', () => {
    assert.equal(numberOf('0'), 0);
    assert.equal(numberOf('12000'), 12000);
    assert.equal(numberOf('1.5'), 1.5);
    assert.equal(numberOf('  ๑๒๐๐๐.๕๐  '), 12000.5);
    assert.equal(numberOf(''), null);
    assert.equal(numberOf('   '), null);
});

test('commas that separate thousands are dropped', () => {
    assert.equal(numberOf('1,500'), 1500);
    assert.equal(numberOf('12,000'), 12000);
    assert.equal(numberOf('๑๒,๐๐๐'), 12000);
    assert.equal(numberOf('1,234,567.50'), 1234567.5);
});

test('a comma anywhere else is refused, never read as a decimal sign', () => {
    for (const typed of ['1,5', '12,00', '1,2345', '1,,000', ',5', '5,', '0,500', '1234,567']) {
        assert.equal(numberOf(typed), null, typed);
    }
    assert.equal(numberOf('1.000,5'), null);
    assert.equal(numberOf('1.5,000'), null);
});

test('text that is not a number is refused', () => {
    for (const typed of ['1.5.2', '1e5', '-1', 'abc', '.5', '5.', '12 000']) {
        assert.equal(numberOf(typed), null, typed);
    }
});

test('a number too large to be exact is refused, not rounded', () => {
    assert.equal(numberOf('9,007,199,254,740,991'), Number.MAX_SAFE_INTEGER);
    assert.equal(numberOf('9007199254740993'), null);
    assert.equal(numberOf('12345678901234567890'), null);
    assert.equal(numberOf('9'.repeat(400)), null);
});
