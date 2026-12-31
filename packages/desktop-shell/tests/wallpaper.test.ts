/** The wallpapers on offer are a file that is fetched: what it answers is checked. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mock, test } from 'node:test';

import { loadWallpapers } from '../src/desktop/api/wallpaper.service.ts';

const file = await readFile(
    new URL('../../ui-framework/assets/wallpapers.json', import.meta.url),
    'utf8',
);

const answer = (body: string): void => {
    mock.method(globalThis, 'fetch', () => Promise.resolve(new Response(body)));
};

test('the file of wallpapers that ships is read whole', async () => {
    answer(file);
    const list = await loadWallpapers();
    assert.ok(list.length > 0);
    assert.deepEqual(list, JSON.parse(file));
});

test('an answer of another shape is refused', async () => {
    const good = { id: 'a', label: { th: 'ก', en: 'A' }, image: 'none' };
    const bad = [
        {},
        null,
        [null],
        [good, { id: 'b', image: 'none' }],
        [{ ...good, label: 'A' }],
        [{ ...good, image: 1 }],
    ];
    for (const body of bad) {
        answer(JSON.stringify(body));
        await assert.rejects(loadWallpapers(), /not a list of wallpapers/, JSON.stringify(body));
    }
});
