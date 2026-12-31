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
