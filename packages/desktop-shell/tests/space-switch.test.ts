import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isTypedKey } from '../src/windows/domain/typed-key.model.ts';
import { createSpaceSwitch } from '../src/windows/presenter/space-switch.presenter.ts';

/** A screen that slides when the test says so, and keeps what was done to it in order. */
function screen(): {
    workspaces: ReturnType<typeof createSpaceSwitch>;
    done: string[];
    slideNext: () => void;
} {
    const done: string[] = [];
    const updates: (() => void)[] = [];
    const workspaces = createSpaceSwitch({
        slide: (direction, update) => {
            done.push(direction);
            updates.push(update);
        },
        parkKeyboard: () => done.push('park'),
        unparkKeyboard: () => done.push('unpark'),
    });
    return { workspaces, done, slideNext: () => updates.shift()?.() };
}

test('the keyboard leaves the old workspace before the screen slides', () => {
    const { workspaces, done, slideNext } = screen();
    workspaces.goTo(1, () => done.push(`arrive on ${workspaces.space}`));
    assert.deepEqual(done, ['park', 'forward']);
    assert.deepEqual([workspaces.space, workspaces.heading], [0, 1]);
    slideNext();
    assert.deepEqual(done, ['park', 'forward', 'arrive on 1', 'unpark']);
});

test('the workspace already headed for is not slid to again', () => {
    const { workspaces, done } = screen();
    workspaces.goTo(0, () => done.push('arrive'));
    assert.deepEqual(done, ['arrive']);
});

test('a switch overtaken by another goes nowhere, and keeps the keyboard parked', () => {
    const { workspaces, done, slideNext } = screen();
    workspaces.goTo(1, () => done.push('second'));
    workspaces.goTo(2, () => done.push('third'));
    done.length = 0;
    slideNext();
    assert.deepEqual(done, []);
    assert.equal(workspaces.space, 0);
    slideNext();
    assert.deepEqual(done, ['third', 'unpark']);
    assert.equal(workspaces.space, 2);
});

test('only a key with Ctrl, ⌘ or Alt gets past a parked keyboard', () => {
    assert.equal(isTypedKey({ key: 'q' }), true);
    assert.equal(isTypedKey({ key: 'Q', shiftKey: true }), true);
    assert.equal(isTypedKey({ key: 'Enter' }), true);
    assert.equal(isTypedKey({ key: '@', altKey: true, shiftKey: true }), false);
    assert.equal(isTypedKey({ key: 'k', ctrlKey: true }), false);
    assert.equal(isTypedKey({ key: 'k', metaKey: true }), false);
});
