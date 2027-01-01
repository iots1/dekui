/** The message that the session has ended: when its button may be used. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SESSION_END_PAUSE_MS } from '../src/shell/constants/session-end.constants.ts';
import { wasSeen } from '../src/shell/session-end.util.ts';

test('a key that was on its way when the message came up does not answer it', () => {
    const shownAt = 5_000;
    assert.equal(wasSeen(shownAt, shownAt), false);
    assert.equal(wasSeen(shownAt, shownAt + SESSION_END_PAUSE_MS - 1), false);
});

test('once the message has stood for a moment, its button works', () => {
    const shownAt = 5_000;
    assert.equal(wasSeen(shownAt, shownAt + SESSION_END_PAUSE_MS), true);
    assert.equal(wasSeen(shownAt, shownAt + 60_000), true);
});
