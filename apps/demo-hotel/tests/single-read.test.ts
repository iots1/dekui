import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createSingleRead } from '../src/shared/presenter/single-read.util.ts';

test('a key pressed again while its read is on the way opens nothing', async () => {
    const reading = createSingleRead();
    const answers: ((stays: number) => void)[] = [];
    const read = (): Promise<number> => new Promise((resolve) => answers.push(resolve));

    const first = reading(read);
    assert.equal(await reading(read), undefined);
    assert.equal(answers.length, 1);
    answers[0]?.(3);
    assert.equal(await first, 3);

    // Answered: the next press asks again.
    const next = reading(read);
    answers[1]?.(0);
    assert.equal(await next, 0);
});

test('a read that fails does not keep the next one out', async () => {
    const reading = createSingleRead();
    await assert.rejects(
        reading(() => Promise.reject(new Error('no answer'))),
        /no answer/,
    );
    assert.equal(await reading(() => Promise.resolve(false)), false);
});
