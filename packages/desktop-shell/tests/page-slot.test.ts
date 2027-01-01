import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createPageSlot } from '../src/windows/presenter/page-slot.presenter.ts';

/** A page that writes down each time it is told that it is gone. */
function page(name: string, told: string[]): { onClose: () => void } {
    return { onClose: () => told.push(name) };
}

test('a window has no page until one is shown', () => {
    const slot = createPageSlot('guests.list');
    assert.throws(() => slot.page, /"guests.list" is still being created/);
});

test('the page is told once that its window is gone', () => {
    const told: string[] = [];
    const slot = createPageSlot('guests.list');
    const guests = page('guests', told);
    assert.equal(slot.show(guests), true);
    assert.equal(slot.page, guests);
    assert.deepEqual(told, []);
    slot.close();
    slot.close();
    assert.deepEqual(told, ['guests']);
});

test('only the page that took the place of the loading one is told', () => {
    const told: string[] = [];
    const slot = createPageSlot('guests.list');
    slot.show(page('loading', told));
    slot.show(page('guests', told));
    slot.close();
    assert.deepEqual(told, ['guests']);
});

test('a page that arrives after its window has gone is told at once, and is not shown', () => {
    const told: string[] = [];
    const slot = createPageSlot('guests.list');
    const loading = page('loading', told);
    slot.show(loading);
    slot.close();
    told.length = 0;
    assert.equal(slot.show(page('guests', told)), false);
    assert.deepEqual(told, ['guests']);
    assert.equal(slot.page, loading);
});

test('a page without the hook closes quietly', () => {
    const slot = createPageSlot('guests.list');
    slot.show({});
    assert.doesNotThrow(() => {
        slot.close();
    });
});

test('a page that fails while it closes does not keep its window', (context) => {
    const reported = context.mock.method(console, 'error', () => undefined);
    const failure = new Error('the timer was gone already');
    const slot = createPageSlot('guests.list');
    slot.show({
        onClose: () => {
            throw failure;
        },
    });
    assert.doesNotThrow(() => {
        slot.close();
    });
    assert.deepEqual(
        reported.mock.calls.map((call): unknown => call.arguments[0]),
        [failure],
    );
});
