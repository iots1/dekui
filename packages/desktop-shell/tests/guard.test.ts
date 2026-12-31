import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    guardOf,
    isFlag,
    isLocalizedText,
    isNumber,
    isText,
    keyOf,
    listOf,
    nullOr,
    undefinedOr,
} from '../src/utils/guard.util.ts';
import type { Guard } from '../src/utils/types/guard.type.ts';

interface Shape {
    name: string;
    note: string | null;
    count?: number;
}

const isShape: Guard<Shape> = guardOf<Shape>({
    name: isText,
    note: nullOr(isText),
    count: undefinedOr(isNumber),
});

test('guards: an object has every field, and may hold more', () => {
    assert.equal(isShape({ name: 'a', note: null }), true);
    assert.equal(isShape({ name: 'a', note: 'b', count: 1, other: true }), true);
    for (const wrong of [
        null,
        'a',
        [],
        {},
        { name: 'a' },
        { name: 1, note: null },
        { name: 'a', note: null, count: '1' },
    ]) {
        assert.equal(isShape(wrong), false, JSON.stringify(wrong));
    }
});

test('guards: a number is finite, and a flag is not a text', () => {
    assert.equal(isNumber(0), true);
    assert.equal(isNumber(Number.NaN), false);
    assert.equal(isNumber('1'), false);
    assert.equal(isFlag(false), true);
    assert.equal(isFlag('false'), false);
});

test('guards: a list is checked item by item, and a union by its table', () => {
    assert.equal(listOf(isText)(['a']), true);
    assert.equal(listOf(isText)(['a', 1]), false);
    assert.equal(listOf(isText)('a'), false);
    const isSide = keyOf<'left' | 'right'>({ left: true, right: true });
    assert.equal(isSide('left'), true);
    assert.equal(isSide('up'), false);
    assert.equal(isSide('toString'), false);
});

test('guards: a text in two languages has both sides', () => {
    assert.equal(isLocalizedText({ th: 'ก', en: null }), true);
    assert.equal(isLocalizedText({ th: 'ก' }), false);
    assert.equal(isLocalizedText('ก'), false);
});
