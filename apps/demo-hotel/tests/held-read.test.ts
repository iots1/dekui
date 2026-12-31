import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createHeldRead } from '../src/shared/presenter/held-read.util.ts';
import type { KeyboardHold } from '../src/shared/presenter/types/keyboard-hold.type.ts';

test('the keyboard is held once for a read, however often its key is pressed', async () => {
    let held = 0;
    let asked = 0;
    const answers: ((stays: number) => void)[] = [];
    const hold: KeyboardHold = async (work) => {
        held += 1;
        return { value: await work };
    };
    const reading = createHeldRead(hold);
    const read = (): Promise<number> => {
        asked += 1;
        return new Promise((resolve) => answers.push(resolve));
    };

    const first = reading(read);
    assert.equal(await reading(read), undefined);
    assert.deepEqual([asked, held], [1, 1]);
    answers[0]?.(3);
    assert.deepEqual(await first, { value: 3 });
});

test('a read the user gave up opens nothing, and the next one asks again', async () => {
    let isGivenUp = true;
    const hold: KeyboardHold = async (work) => (isGivenUp ? null : { value: await work });
    const reading = createHeldRead(hold);

    assert.equal(await reading(() => Promise.resolve(false)), undefined);
    isGivenUp = false;
    assert.deepEqual(await reading(() => Promise.resolve(false)), { value: false });
});

test('a read that fails says so, and does not keep the next one out', async () => {
    const hold: KeyboardHold = async (work) => ({ value: await work });
    const reading = createHeldRead(hold);

    await assert.rejects(
        reading(() => Promise.reject(new Error('no answer'))),
        /no answer/,
    );
    assert.deepEqual(await reading(() => Promise.resolve(1)), { value: 1 });
});
