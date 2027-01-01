/** A failure that no page caught: what the user is told of it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ApiError } from '../src/api/api-client.service.ts';
import { unhandledMessageOf } from '../src/shell/unhandled.util.ts';

const UNEXPECTED = 'Something went wrong. Check your last step before you go on.';

test('what the server refused is told as the client words it', () => {
    const refused = new ApiError(403, {
        status: { code: 403000, message: 'Forbidden' },
        errors: [
            { code: 'FORBIDDEN', title: 'Forbidden', detail: 'reservation:check_in is needed' },
        ],
    });
    assert.equal(unhandledMessageOf(refused), 'You have no permission to do this');
});

test('a read that its page gave up is not told', () => {
    const givenUp = new ApiError(0, { status: { code: 0, message: 'given up' } }, true);
    assert.equal(unhandledMessageOf(givenUp), null);
});

test('any other failure is told in words for the user, not in those of the code', () => {
    const thrown: unknown[] = [
        new TypeError("Cannot read properties of undefined (reading 'id')"),
        'no rooms',
        undefined,
        null,
        { message: 'looks like an error' },
    ];
    for (const reason of thrown) assert.equal(unhandledMessageOf(reason), UNEXPECTED);
});

test('the end of the session is not told a second time: the desktop has said it', () => {
    const signedOut = new ApiError(401, {
        status: { code: 401000, message: 'Unauthorized' },
        errors: [{ code: 'UNAUTHORIZED', title: 'Unauthorized', detail: 'Nobody is signed in' }],
    });
    assert.equal(unhandledMessageOf(signedOut), null);
});
