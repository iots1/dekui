/** What a page does around a write and the save of a form. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readAgainOnRefusal, writeThenReload } from '../src/pages/page-data.util.ts';

/** A page that writes down what it is told, and how often it was read again. */
function page(): {
    told: string[];
    reads: () => number;
    toast: (message: string, tone?: string) => void;
    reload: () => Promise<void>;
} {
    const told: string[] = [];
    let reads = 0;
    return {
        told,
        reads: () => reads,
        toast: (message, tone) => told.push(`${tone ?? ''}: ${message}`),
        reload: (): Promise<void> => {
            reads += 1;
            return Promise.resolve();
        },
    };
}

test('a write is said to be done or why not, and the page is read again either way', async () => {
    const ctx = page();
    await writeThenReload(ctx, () => Promise.resolve(), 'Deleted', ctx.reload);
    assert.deepEqual([ctx.told, ctx.reads()], [['success: Deleted'], 1]);
    const refuse = (): Promise<void> => Promise.reject(new Error('It is in use'));
    await writeThenReload(ctx, refuse, 'Deleted', ctx.reload);
    assert.deepEqual([ctx.told, ctx.reads()], [['success: Deleted', 'error: It is in use'], 2]);
});

test('form save: the page is read again when it is refused, and the refusal reaches the form', async () => {
    let reads = 0;
    const reload = (): Promise<void> => {
        reads += 1;
        return Promise.resolve();
    };
    const save = readAgainOnRefusal(
        (code: string) =>
            code === 'taken'
                ? Promise.reject(new Error('This value is already used'))
                : Promise.resolve(code),
        reload,
    );
    // After a save the form closes first, and the page reads then: not here.
    assert.equal(await save('A1'), 'A1');
    assert.equal(reads, 0);
    await assert.rejects(save('taken'), /already used/);
    assert.equal(reads, 1);
});
