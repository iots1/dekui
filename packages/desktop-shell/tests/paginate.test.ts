import assert from 'node:assert/strict';
import { test } from 'node:test';

import { paginate, rangeText } from '../src/utils/paginate.util.ts';

const rows = Array.from({ length: 36 }, (_, i) => i + 1);

test('pages a list and reports it like a server would', () => {
    const { rows: page, pagination } = paginate(rows, 2, 20);
    assert.deepEqual(page, rows.slice(20));
    assert.deepEqual(pagination, { page: 2, page_size: 20, total: 36, total_pages: 2 });
    assert.equal(rangeText(pagination), '21–36 of 36');
});

test('a page outside the list is clamped, and an empty list still has one page', () => {
    assert.equal(paginate(rows, 9, 20).pagination.page, 2);
    assert.equal(paginate(rows, 0, 20).pagination.page, 1);
    const empty = paginate([], 3, 20);
    assert.deepEqual(empty.pagination, { page: 1, page_size: 20, total: 0, total_pages: 1 });
    assert.equal(rangeText(empty.pagination), '0 records');
});
