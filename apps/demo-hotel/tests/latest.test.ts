import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createLatest } from '../src/shared/presenter/latest.util.ts';

test('only the answer to the latest question is taken, in whatever order they come', () => {
    const questions = createLatest();
    const isFirstLatest = questions.ask();
    assert.equal(isFirstLatest(), true);
    const isSecondLatest = questions.ask();
    assert.equal(isFirstLatest(), false);
    assert.equal(isSecondLatest(), true);
    questions.drop();
    assert.equal(isSecondLatest(), false);
    assert.equal(questions.ask()(), true);
});
