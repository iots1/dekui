import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createTranslator, localized } from '../src/i18n/i18n.util.ts';
import { formatDate, formatDateLong, parseDate } from '../src/utils/date.util.ts';

test('the English text is the key, and {name} takes a value', () => {
    const thai = { 'Room {room}': 'ห้อง {room}' };
    assert.equal(createTranslator(thai, 'en')('Room {room}', { room: 101 }), 'Room 101');
    assert.equal(createTranslator(thai, 'th')('Room {room}', { room: 101 }), 'ห้อง 101');
});

test('the other language stands in for a side never written', () => {
    assert.equal(localized({ th: 'ก', en: 'A' }, 'th'), 'ก');
    assert.equal(localized({ th: 'ก', en: null }, 'en'), 'ก');
    assert.equal(localized({ th: null, en: null }, 'th'), '');
    assert.equal(localized(undefined, 'en'), '');
});

test('Thai screens show the Buddhist year, data stays ISO', () => {
    assert.equal(formatDate('2027-02-01', 'th'), '01/02/2570');
    assert.equal(formatDate('2027-02-01', 'en'), '01/02/2027');
    assert.equal(formatDateLong('2027-02-01', 'th'), '1 กุมภาพันธ์ 2570');
    assert.deepEqual(parseDate('01022570'), { iso: '2027-02-01' });
});
