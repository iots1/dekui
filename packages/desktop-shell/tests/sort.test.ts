/** Column sorting: the header cycle, the local order and the API parameter. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nextSort, sortParam, sortRows } from '../src/utils/sort.util.ts';
import type { SortDirection } from '../src/utils/types/sort-direction.type.ts';
import type { SortValue } from '../src/utils/types/sort-value.type.ts';

test('a column goes ascending, descending, then back to the list order', () => {
    const first = nextSort(null, 2);
    assert.deepEqual(first, { column: 2, direction: 'asc' });
    const second = nextSort(first, 2);
    assert.deepEqual(second, { column: 2, direction: 'desc' });
    assert.equal(nextSort(second, 2), null);
    assert.deepEqual(nextSort(second, 0), { column: 0, direction: 'asc' });
});

test('numbers, Thai text and empty values sort as a reader expects', () => {
    const order = (values: SortValue[], direction: SortDirection): SortValue[] =>
        sortRows(values, (v) => v, direction);
    assert.deepEqual(order(['10', '2', '1'], 'asc'), ['1', '2', '10']);
    // A leading vowel is sorted after its consonant, as in a Thai dictionary.
    assert.deepEqual(order(['ขาว', 'เก่ง', 'คำ'], 'asc'), ['เก่ง', 'ขาว', 'คำ']);
    assert.deepEqual(order([null, 1, 3], 'asc'), [1, 3, null]);
    assert.deepEqual(order([null, 1, 3], 'desc'), [3, 1, null]);
});

test('ties keep the order they arrived in', () => {
    const rows = [
        { id: 'a', rank: 1 },
        { id: 'b', rank: 0 },
        { id: 'c', rank: 1 },
    ];
    const ids = sortRows(rows, (r) => r.rank, 'desc').map((r) => r.id);
    assert.deepEqual(ids, ['a', 'c', 'b']);
});

test('the API parameter lists every field, reversing those marked', () => {
    assert.equal(sortParam(['first_name', 'last_name'], 'desc'), 'first_name:desc,last_name:desc');
    assert.equal(sortParam(['-birth_date'], 'asc'), 'birth_date:desc');
    assert.equal(sortParam(['-birth_date'], 'desc'), 'birth_date:asc');
});
