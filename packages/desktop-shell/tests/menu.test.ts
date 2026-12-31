import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IMenuItem } from '../src/widgets/interfaces/menu-item.interface.ts';
import type { IMenuWait } from '../src/widgets/interfaces/menu-wait.interface.ts';
import { awaitMenuItems } from '../src/widgets/menu.util.ts';

const items: IMenuItem[] = ['one', 'two', 'three'].map((title) => ({ title, run: (): void => {} }));

/** A menu that writes down what is done to it. */
function waiting({ isOpen = true, typed = null as number | null } = {}): {
    menu: IMenuWait;
    done: string[];
} {
    const done: string[] = [];
    const menu: IMenuWait = {
        isOpen: () => isOpen,
        typedNumber: () => typed,
        show: (loaded) => done.push(`show ${loaded.length}`),
        choose: (item) => done.push(`choose ${item.title}`),
        close: () => done.push('close'),
        fail: (error) => done.push(`fail ${String(error)}`),
    };
    return { menu, done };
}

test('menu: what arrives is shown, and nothing is picked that was not asked for', async () => {
    const { menu, done } = waiting();
    await awaitMenuItems(Promise.resolve(items), menu);
    assert.deepEqual(done, ['show 3']);
});

test('menu: a number typed while reading picks its item once it is shown', async () => {
    const { menu, done } = waiting({ typed: 3 });
    await awaitMenuItems(Promise.resolve(items), menu);
    assert.deepEqual(done, ['show 3', 'choose three']);
});

test('menu: a number that no item has picks nothing', async () => {
    const { menu, done } = waiting({ typed: 4 });
    await awaitMenuItems(Promise.resolve(items), menu);
    assert.deepEqual(done, ['show 3']);
});

test('menu: what arrives after the menu was dismissed is dropped, a failure too', async () => {
    const { menu, done } = waiting({ isOpen: false, typed: 1 });
    await awaitMenuItems(Promise.resolve(items), menu);
    await awaitMenuItems(Promise.reject(new Error('late')), menu);
    assert.deepEqual(done, []);
});

test('menu: with nothing to show it closes', async () => {
    const { menu, done } = waiting({ typed: 1 });
    await awaitMenuItems(Promise.resolve([]), menu);
    assert.deepEqual(done, ['close']);
});

test('menu: when the items cannot be read it closes and says why', async () => {
    const { menu, done } = waiting({ typed: 1 });
    await awaitMenuItems(Promise.reject(new Error('offline')), menu);
    assert.deepEqual(done, ['close', 'fail Error: offline']);
});
