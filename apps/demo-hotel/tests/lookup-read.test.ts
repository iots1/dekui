/** What a lookup field is given when its read fails, and who is told. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readLookup } from '../src/shared/presenter/lookup-read.util.ts';

/** A page that writes down what it is told. */
function page(): { told: string[]; toast: (message: string, tone?: string) => void } {
    const told: string[] = [];
    return { told, toast: (message, tone) => told.push(`${tone ?? ''}: ${message}`) };
}

test('what the read finds is handed on, and nothing is told', async () => {
    const ctx = page();
    const { signal } = new AbortController();
    assert.deepEqual(await readLookup(ctx, signal, () => Promise.resolve(['hana'])), ['hana']);
    assert.deepEqual(ctx.told, []);
});

test('a read that fails while it is still wanted is told, and finds nothing', async () => {
    const ctx = page();
    const { signal } = new AbortController();
    const found = await readLookup(ctx, signal, () => Promise.reject(new Error('No server')));
    assert.deepEqual(found, []);
    assert.deepEqual(ctx.told, ['error: No server']);
});

test('a read that fails after it was given up finds nothing, and nobody is told', async () => {
    const ctx = page();
    const asking = new AbortController();
    const found = readLookup(
        ctx,
        asking.signal,
        () =>
            new Promise<string[]>((_, fail) => {
                asking.signal.addEventListener('abort', () => {
                    fail(new Error('given up'));
                });
            }),
    );
    asking.abort();
    assert.deepEqual(await found, []);
    assert.deepEqual(ctx.told, []);
});
