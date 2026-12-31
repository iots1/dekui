import assert from 'node:assert/strict';
import { test } from 'node:test';

import { stopComposingKey } from '../src/keymap/keyboard.service.ts';

/** What the listener did to a key that reports this much. */
function press(key: string, isComposing: boolean): { isStopped: boolean; isPrevented: boolean } {
    const done = { isStopped: false, isPrevented: false };
    const event = {
        key,
        isComposing,
        stopImmediatePropagation: (): void => {
            done.isStopped = true;
        },
        preventDefault: (): void => {
            done.isPrevented = true;
        },
    };
    stopComposingKey(event);
    return done;
}

test('a key of a word being composed reaches no widget, and stays with the input method', () => {
    assert.deepEqual(press('Enter', true), { isStopped: true, isPrevented: false });
});

test('an Escape that drops a word does not also close the dialog', () => {
    assert.deepEqual(press('Escape', true), { isStopped: true, isPrevented: true });
});

test('every other key goes its way untouched', () => {
    assert.deepEqual(press('Enter', false), { isStopped: false, isPrevented: false });
    assert.deepEqual(press('Escape', false), { isStopped: false, isPrevented: false });
});
