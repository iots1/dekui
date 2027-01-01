/** docs/developer-guideline.html is written by hand: this keeps it whole, and true to the repository. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const page = readFileSync(join(root, 'docs/developer-guideline.html'), 'utf8');
const body = page.slice(page.indexOf('<body>'));

// README says to delete the example application once there is one of your own.
const EXAMPLE = 'apps/demo-hotel/';

const all = (pattern: RegExp, text: string = body): string[] =>
    [...text.matchAll(pattern)].map(([, found = '']) => found);

test('every text is there in Thai and in English, side by side', () => {
    const languages = all(/<\w+ lang="(th|en)"/g);
    assert.ok(languages.length > 0);
    for (let index = 0; index < languages.length; index += 2) {
        const pair = languages.slice(index, index + 2);
        assert.deepEqual(pair, ['th', 'en'], `text ${index / 2 + 1} lacks a language`);
    }
});

test('every link within the page leads somewhere, and every section is in the contents', () => {
    const ids = all(/ id="([^"]+)"/g);
    for (const target of all(/href="#([^"]+)"/g)) assert.ok(ids.includes(target), `#${target}`);
    const contents = all(/<li><a href="#([^"]+)"/g);
    assert.deepEqual(contents, all(/<h2 id="([^"]+)"/g));
});

test('the files it names exist', () => {
    const named = [
        ...all(/<code[^>]*>((?:apps|packages|docs|\.claude|\.github)\/[\w./-]*)<\/code>/g),
        ...all(/url\(\.\.\/([^)]+)\)/g, page),
        ...all(/github\.com\/iots1\/dekui\/(?:blob|tree)\/main\/([^"]+)"/g),
    ];
    assert.ok(named.length > 0);
    const isExampleDeleted = !existsSync(join(root, EXAMPLE));
    for (const path of named) {
        if (isExampleDeleted && path.startsWith(EXAMPLE)) continue;
        assert.ok(existsSync(join(root, path)), path);
    }
});

/** What the script of the page colours in the code, each part as `kind text`. */
function colouredIn(code: string): unknown {
    const from = page.indexOf('const KEYWORDS = new Set');
    const to = page.indexOf('function paint(');
    assert.ok(
        from !== -1 && to > from,
        'the script of the page no longer has the colours where this test looks',
    );
    const script = `${page.slice(from, to)}
        partsOf(code).map(([start, end, kind]) => kind + ' ' + code.slice(start, end)).join('\\n');`;
    return runInNewContext(script, { code });
}

test('the code of the page is coloured for what it is', () => {
    const expected: readonly (readonly [string, readonly string[]])[] = [
        [
            "import type { IGuest } from './a.ts';",
            ['keyword import', 'keyword type', 'type IGuest', 'keyword from', "string './a.ts'"],
        ],
        // A key and a member are no keywords, whatever their names.
        [
            "h('b', { type: 'x', class: y }); api.delete(1);",
            ['call h', "string 'b'", "string 'x'", 'call delete', 'number 1'],
        ],
        ['a ? null : b', ['keyword null']],
        [
            'const a: string | null = b; // it',
            ['keyword const', 'type string', 'keyword null', 'comment // it'],
        ],
        // The code inside a template is code, its braces too.
        ['`a ${f({ b: 1 })} c` + d', ['string `a ${', 'call f', 'number 1', 'string } c`']],
        ['`http://x` /* `no` */', ['string `http://x`', 'comment /* `no` */']],
        // A slash divides, or opens a pattern.
        ["a / b / c; d(/'[/]/g);", ['call d', "string /'[/]/g"]],
        ["'it\\'s // text'", ["string 'it\\'s // text'"]],
        ['`never closed', ['string `never closed']],
    ];
    for (const [code, parts] of expected) assert.equal(colouredIn(code), parts.join('\n'), code);
});
