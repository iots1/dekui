/** The published guideline holds the files it refers to. The page that is read here is the real one. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { FILES_SLOT } from '../src/site/constants/guideline.constants.ts';
import { filesNamedIn, fontsNamedIn, withFiles } from '../src/site/guideline.util.ts';

const page = readFileSync(
    new URL('../../../docs/developer-guideline.html', import.meta.url),
    'utf8',
);
const filesIn = (filled: string): unknown =>
    JSON.parse(/ id="files">(.*?)<\/script>/s.exec(filled)?.[1] ?? '');

test('a file is found by its link and its name, and once; a sample needs no more of its file', () => {
    const text = `<figure data-source="apps/a.ts"><code>apps/a.ts</code></figure>
        <code>docs/b.md</code> <figure data-source="apps/c.ts"></figure>
        <a href="https://github.com/iots1/dekui/blob/main/AGENTS.md"> <code>docs/b.md</code>
        <code>packages/</code> <code>pnpm test</code>`;
    assert.deepEqual(filesNamedIn(text), ['AGENTS.md', 'docs/b.md']);
});

test('the page has a place for the files, and is filled with each of them', () => {
    const named = filesNamedIn(page);
    assert.ok(named.length > 0);
    const filled = withFiles(page, (path) => `text of ${path}`);
    assert.deepEqual(
        filesIn(filled),
        Object.fromEntries(named.map((path) => [path, `text of ${path}`])),
    );
});

test('no file can end the script it stands in, or change under way', () => {
    const text = '</script><img src=x> $& $1 {}';
    const filled = withFiles(`<code>docs/b.md</code>${FILES_SLOT}`, () => text);
    assert.equal(filled.match(/<\/script>/g)?.length, 1);
    assert.deepEqual(filesIn(filled), { 'docs/b.md': text });
});

test('a file that is not there is left out, and the page is published all the same', () => {
    const source = `<code>docs/a.md</code><code>docs/b.md</code>${FILES_SLOT}`;
    const filled = withFiles(source, (path) => (path === 'docs/a.md' ? null : 'b'));
    assert.deepEqual(filesIn(filled), { 'docs/b.md': 'b' });
});

test('a page without a place for them is not published as if it had one', () => {
    assert.throws(() => withFiles('<p></p>', () => ''), /no <script/);
});

test('the fonts that the page is shown in are found, each once and by its path from the page', () => {
    const fonts = fontsNamedIn(page);
    assert.ok(fonts.length >= 4);
    assert.equal(new Set(fonts).size, fonts.length);
    for (const font of fonts) {
        assert.match(font, /^\.\.\/packages\/ui-framework\/assets\/fonts\/[\w-]+\.woff2$/);
        assert.ok(existsSync(new URL(`../../../docs/${font}`, import.meta.url)), font);
    }
});

test('a file of the styles that is not a font of the kit stops the publishing', () => {
    const font = 'url(../packages/ui-framework/assets/fonts/sarabun-thai-400-normal.woff2)';
    assert.deepEqual(fontsNamedIn(`src: ${font}; src: ${font}; marker-end="url(#arrow)"`), [
        '../packages/ui-framework/assets/fonts/sarabun-thai-400-normal.woff2',
    ]);
    for (const other of [
        "url('../packages/ui-framework/assets/fonts/sarabun-thai-400-normal.woff2')",
        'url(../packages/ui-framework/assets/icons.svg)',
        'url(../../elsewhere/sarabun-thai-400-normal.woff2)',
        'url(fonts/sarabun-thai-400-normal.woff2)',
    ]) {
        assert.throws(() => fontsNamedIn(`src: ${font}; src: ${other};`), /font of the kit/, other);
    }
});
