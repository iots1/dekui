/** Searches and dashboards: what the modules answer to the shell. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { answersOf } from '../src/shell/answers.util.ts';

test('one that fails to answer is reported, and the others are still shown', async () => {
    const failure = new Error('no rooms');
    const reported: unknown[] = [];
    const answers = await answersOf(
        [Promise.resolve('guests'), Promise.reject(failure), Promise.resolve('stays')],
        (error) => reported.push(error),
    );
    assert.deepEqual(answers, ['guests', 'stays']);
    assert.deepEqual(reported, [failure]);
});

test('one that fails after the question was given up is left out, and nothing is reported', async () => {
    const asking = new AbortController();
    const reported: unknown[] = [];
    const answers = answersOf(
        [Promise.resolve('guests'), Promise.reject(new Error('given up'))],
        (error) => reported.push(error),
        asking.signal,
    );
    asking.abort();
    assert.deepEqual(await answers, ['guests']);
    assert.deepEqual(reported, []);
});

test('one that fails while the question is still wanted is reported, with a signal too', async () => {
    const failure = new Error('no rooms');
    const reported: unknown[] = [];
    const { signal } = new AbortController();
    assert.deepEqual(
        await answersOf([Promise.reject(failure)], (error) => reported.push(error), signal),
        [],
    );
    assert.deepEqual(reported, [failure]);
});
