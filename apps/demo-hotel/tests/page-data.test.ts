/** What a page does around the save of a form. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readAgainOnRefusal } from '../src/shared/presenter/page-data.util.ts';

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
