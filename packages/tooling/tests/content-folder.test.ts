/**
 * The scripts and styles of a built site stand in a folder named for what it holds, and the page
 * leads there. A link that stays behind leads to a file that has moved: a blank page.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

import { appFiles } from '../src/generate/app-templates.util.ts';
import { IMPORT_MAP, PAGE_LINK } from '../src/site/constants/site-files.constants.ts';
import { folderNameOf, nameOf, withFolder } from '../src/site/content-folder.util.ts';
import { withPolicy } from '../src/site/security.util.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));

const FILES = {
    'src/main.entry.js': "import './page.js';",
    'src/page.js': 'export const page = 1;',
    'dist/app.css': 'body { margin: 0; }',
};

function folderOf(t: TestContext, files: Record<string, string>): string {
    const folder = mkdtempSync(join(tmpdir(), 'dekui-folder-'));
    t.after(() => {
        rmSync(folder, { recursive: true, force: true });
    });
    for (const [path, content] of Object.entries(files)) {
        mkdirSync(dirname(join(folder, path)), { recursive: true });
        writeFileSync(join(folder, path), content);
    }
    return folder;
}

const named = (files: Record<string, string>): string =>
    nameOf(Object.entries(files).map(([path, content]) => [path, Buffer.from(content)]));

test('the same files give the same name, in whatever order they come', () => {
    const name = named(FILES);
    assert.match(name, /^[0-9a-f]{16}$/);
    assert.equal(named(Object.fromEntries(Object.entries(FILES).reverse())), name);
});

test('a file that changes, moves or is added changes the name', () => {
    const { 'src/page.js': page, ...rest } = FILES;
    const names = [
        FILES,
        { ...FILES, 'src/page.js': 'export const page = 2;' },
        { ...rest, 'src/pages.js': page },
        { ...FILES, 'src/empty.js': '' },
    ].map(named);
    assert.equal(new Set(names).size, names.length);
});

test('what one file ends with is not read as the next file', () => {
    assert.notEqual(named({ 'a.js': 'x', 'b.js': 'y' }), named({ 'a.js': 'xb.js\u00001\u0000y' }));
    assert.notEqual(named({ 'a.js': 'x', 'b.js': 'y' }), named({ 'a.js': 'xb.js\u0000y' }));
});

test('a folder is named for its files, wherever they stand in it', (t) => {
    assert.equal(folderNameOf(folderOf(t, FILES)), named(FILES));
});

const PAGE = `<html><head>
<meta charset="UTF-8" />
<link rel="manifest" href="manifest.webmanifest" />
<link rel="icon" href="assets/icon.svg" />
<link rel="help" href="https://example.com/dist/app.css" />
<link rel="stylesheet" href="dist/app.css" />
<script type="importmap">
    { "imports": { "kit": "./kit/index.js", "kit/mock": "./kit/mock/index.js", "far": "https://example.com/far.js" } }
</script>
<script type="module" src="src/main.entry.js"></script>
</head><body><a href="#top">Top</a><a href="/dist/app.css">Styles</a></body></html>`;

const INSIDE = ['dist/app.css', 'kit/index.js', 'kit/mock/index.js', 'src/main.entry.js'];
const isInside = (file: string): boolean => INSIDE.includes(file);

test('a link to a file of the folder leads into it, and any other stays', () => {
    const page = withFolder(PAGE, '0123456789abcdef', isInside);
    const links = [...page.matchAll(PAGE_LINK)].map(([, path]) => path);
    assert.deepEqual(links, [
        'manifest.webmanifest',
        'assets/icon.svg',
        'https://example.com/dist/app.css',
        '0123456789abcdef/dist/app.css',
        '0123456789abcdef/src/main.entry.js',
        '#top',
        '/dist/app.css',
    ]);
});

test('only the address of a link changes, also when its attribute is named like it', () => {
    const page = withFolder('<script src="src"></script>', '0123456789abcdef', () => true);
    assert.equal(page, '<script src="0123456789abcdef/src"></script>');
});

test('the files of the import map lead into the folder, and its names stay', () => {
    const page = withFolder(PAGE, '0123456789abcdef', isInside);
    const [, map = ''] = IMPORT_MAP.exec(page) ?? [];
    assert.deepEqual(JSON.parse(map), {
        imports: {
            kit: './0123456789abcdef/kit/index.js',
            'kit/mock': './0123456789abcdef/kit/mock/index.js',
            far: 'https://example.com/far.js',
        },
    });
});

test('an address elsewhere stays, whatever the folder holds', () => {
    const page = withFolder(PAGE, '0123456789abcdef', () => true);
    for (const link of [
        'href="https://example.com/dist/app.css"',
        'href="#top"',
        'href="/dist/app.css"',
        '"far": "https://example.com/far.js"',
    ]) {
        assert.ok(page.includes(link), link);
    }
});

test('a page whose files all stay outside is not changed', () => {
    assert.equal(
        withFolder(PAGE, '0123456789abcdef', () => false),
        PAGE,
    );
});

test('a link that cannot be read stops the build', () => {
    for (const link of ["<link href='dist/app.css' />", '<script src = "src/main.entry.js">']) {
        const page = PAGE.replace('</head>', `${link}</head>`);
        assert.throws(() => withFolder(page, '0123456789abcdef', isInside), /link/);
    }
});

/** The scripts and styles of an application, and the kit: what the build puts into the folder. */
const isBuilt = (file: string): boolean => /^(src|mock|dist|packages)\//.test(file);

const pages = {
    'the demo': readFileSync(join(root, 'apps/demo-hotel/index.html'), 'utf8'),
    'a new application': appFiles({ app: 'front-desk', title: 'Front desk' })['index.html'] ?? '',
};

for (const [name, source] of Object.entries(pages)) {
    test(`the page of ${name} loads its scripts and styles from the folder`, () => {
        const page = withFolder(source, '0123456789abcdef', isBuilt);
        const [, map = '{}'] = IMPORT_MAP.exec(page) ?? [];
        const named: unknown = JSON.parse(map);
        assert.ok(typeof named === 'object' && named !== null && 'imports' in named);
        const files = Object.values(named.imports ?? {});
        assert.ok(files.length >= 3);
        for (const file of files) assert.match(String(file), /^\.\/0123456789abcdef\/packages\//);
        assert.match(page, /<script type="module" src="0123456789abcdef\/src\/main\.entry\.ts">/);
        const styles = [...page.matchAll(/rel="stylesheet" href="([^"]+)"/g)].map(
            ([, path]) => path,
        );
        assert.ok(styles.length >= 2);
        for (const style of styles) assert.match(style ?? '', /^0123456789abcdef\//);
        assert.match(page, /href="manifest\.webmanifest"/);
        assert.match(page, /href="assets\/icon\.svg"/);
    });

    test(`the policy of ${name} allows the import map as it is once it leads into the folder`, () => {
        const page = withPolicy(withFolder(source, '0123456789abcdef', isBuilt));
        const [, map = ''] = IMPORT_MAP.exec(page) ?? [];
        assert.match(map, /0123456789abcdef/);
        const hash = createHash('sha256').update(map).digest('base64');
        assert.ok(page.includes(`script-src 'self' 'sha256-${hash}'`));
    });
}
