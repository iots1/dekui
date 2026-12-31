import assert from 'node:assert/strict';
import { test } from 'node:test';

import { comboFromEvent, keepsEnter } from '../src/keymap/keyboard.service.ts';
import {
    addDays,
    daysBetween,
    formatDate,
    formatDateLong,
    parseDate,
    parseTime,
} from '../src/utils/date.util.ts';
import { thaiRowToDigits } from '../src/utils/digit-input.util.ts';
import { getPath, setPath } from '../src/utils/object.util.ts';
import {
    listView,
    matchOptions,
    resolveCommit,
    takesHighlight,
} from '../src/widgets/combobox-match.util.ts';
import type { ICommit } from '../src/widgets/interfaces/commit.interface.ts';
import type { IOption } from '../src/widgets/interfaces/option.interface.ts';

const ROOM_TYPES: IOption[] = [
    { value: 'single', label: 'Single', code: '1' },
    { value: 'double', label: 'Double', code: '2' },
    { value: 'suite', label: 'Suite', code: '3' },
];

test('dates are typed as digits, and impossible days are refused', () => {
    assert.deepEqual(parseDate('01022027'), { iso: '2027-02-01' });
    assert.deepEqual(parseDate('1/2/2027'), { iso: '2027-02-01' });
    assert.deepEqual(parseDate('2027-02-01'), { iso: '2027-02-01' });
    assert.equal(typeof parseDate('31022027')?.error, 'string');
    assert.equal(typeof parseDate('1/2/27')?.error, 'string');
    assert.equal(parseDate(''), null);
    assert.equal(formatDate('2027-02-01'), '01/02/2027');
    assert.equal(formatDateLong('2027-02-01'), '1 February 2027');
});

test('nights are counted across months and years', () => {
    assert.equal(addDays('2026-12-30', 3), '2027-01-02');
    assert.equal(daysBetween('2026-12-30', '2027-01-02'), 3);
    assert.equal(daysBetween('2027-01-02', '2026-12-30'), -3);
});

test('time', () => {
    assert.deepEqual(parseTime('930'), { time: '09:30' });
    assert.equal(typeof parseTime('2460')?.error, 'string');
});

test('shortcuts use the physical key, so another layout does not break them', () => {
    assert.equal(comboFromEvent({ code: 'KeyS', key: 'ห', ctrlKey: true }), 'Mod+S');
    assert.equal(comboFromEvent({ code: 'KeyS', key: 'ы', metaKey: true }), 'Mod+S');
    assert.equal(comboFromEvent({ code: 'Digit2', key: '/', altKey: true }), 'Alt+2');
    assert.equal(comboFromEvent({ code: 'F9', key: 'F9' }), 'F9');
});

test('option codes still match when typed with the Thai layout', () => {
    assert.equal(thaiRowToDigits('ๅ/-'), '123');
    assert.equal(matchOptions(ROOM_TYPES, '-')[0]?.label, 'Suite');
});

test('combobox: arrowing to an option and pressing Enter selects it', () => {
    const base = { options: ROOM_TYPES, value: null, text: '', highlighted: ROOM_TYPES[2] };
    assert.equal(resolveCommit({ ...base, isPicked: true }).value, 'suite');
    // cleared the box without arrowing: stays empty even though a row is highlighted
    assert.equal(resolveCommit(base).value, null);
    // already holding a value, arrowed to another one
    assert.equal(
        resolveCommit({ ...base, value: 'single', text: 'Single', isPicked: true }).value,
        'suite',
    );
});

test('combobox: Enter takes the highlight of a list that was asked for, Tab does not', () => {
    const asked = { hasArrowed: false, hasAsked: true };
    assert.equal(takesHighlight({ ...asked, key: 'Enter' }), true);
    assert.equal(takesHighlight({ ...asked, key: 'Tab' }), false);
    // a box cleared by hand opens the list too, and must stay empty
    assert.equal(takesHighlight({ key: 'Enter', hasArrowed: false, hasAsked: false }), false);
    assert.equal(takesHighlight({ key: 'Tab', hasArrowed: true, hasAsked: false }), true);
    assert.equal(takesHighlight({ key: undefined, hasArrowed: true, hasAsked: true }), false);
});

test('combobox: unmatched text is kept only when free text is allowed', () => {
    const base = { options: ROOM_TYPES, value: null, text: 'loft' };
    assert.equal(resolveCommit(base).isUnmatched, true);
    assert.equal(resolveCommit({ ...base, canBeFreeText: true }).value, 'loft');
});

test('combobox: untouched text keeps its value whatever is highlighted', () => {
    const options = [
        { value: 'garden', label: 'garden', key: 'a' },
        { value: 'sea', label: 'sea' },
    ];
    const leave = (value: string): ICommit<IOption> =>
        resolveCommit<IOption>({
            options,
            value,
            text: value,
            highlighted: options[1],
            canBeFreeText: true,
        });
    // free text, and a value shared by two options
    assert.deepEqual(leave('courtyard'), { value: 'courtyard', text: 'courtyard' });
    assert.deepEqual(leave('garden'), { value: 'garden', text: 'garden' });
});

test('combobox: an opened list starts at the current value, past the first page too', () => {
    const options = Array.from({ length: 77 }, (_, i) => ({ value: i, label: `p${i}` }));
    const view = listView(options, { value: 60, query: '' });
    assert.equal(view.rows.length, 50);
    assert.equal(view.rows[view.index]?.value, 60);
    assert.equal(listView(options, { value: 2, query: '' }).index, 2);
    assert.equal(listView(options, { value: null, query: '' }).index, 0);
});

test('Enter stays with what has the keyboard before it reaches the page', () => {
    const element = (tag: string): EventTarget =>
        Object.assign(new EventTarget(), {
            closest: (selector: string) => selector.split(', ').find((s) => s === tag) ?? null,
        });
    assert.equal(keepsEnter(element('button')), true);
    assert.equal(keepsEnter(element('textarea')), true);
    assert.equal(keepsEnter(element('input')), false);
    assert.equal(keepsEnter(null), false);
    assert.equal(keepsEnter(new EventTarget()), false);
});

test('a path is written and read through objects and arrays', () => {
    const form = { guest: null, addresses: [{ zipcode: '10110' }] };
    setPath(form, 'guest.name.th', 'สมชาย');
    setPath(form, 'addresses.0.zipcode', '50000');
    assert.deepEqual(form, {
        guest: { name: { th: 'สมชาย' } },
        addresses: [{ zipcode: '50000' }],
    });
    assert.equal(getPath(form, 'guest.name.th'), 'สมชาย');
    assert.equal(getPath(form, 'addresses.0.zipcode'), '50000');
    assert.equal(getPath(form, 'addresses.1.zipcode'), undefined);
    assert.equal(getPath(form, 'guest.phone.home'), undefined);
});

test('a path never leads into a prototype', () => {
    const paths = ['__proto__.polluted', 'constructor.prototype.polluted', 'a.prototype.polluted'];
    for (const path of paths) {
        const target = {};
        assert.throws(() => setPath(target, path, 1), /prototype/);
        assert.deepEqual(target, {}, 'nothing is written on the way to the refused key');
        assert.equal(getPath({}, path), undefined);
    }
    assert.equal('polluted' in {}, false);
    assert.equal(getPath({}, '__proto__'), undefined);
    assert.equal(getPath({}, 'constructor.name'), undefined);
});

test('a path only steps into what an object holds itself', () => {
    const inherited = { own: 'yes' };
    const target = {};
    Object.setPrototypeOf(target, { shared: inherited });
    assert.equal(getPath(target, 'shared.own'), undefined);
    setPath(target, 'shared.own', 'no');
    assert.equal(inherited.own, 'yes');
    assert.equal(getPath(target, 'shared.own'), 'no');
});
