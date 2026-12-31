/** A built site that lacks a file it loads is a blank page, and nothing else says so. */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test, type TestContext } from 'node:test';

import { missingFiles } from '../src/site/site-files.util.ts';

const PAGE = `<html><head>
<link rel="stylesheet" href="dist/app.css" />
<link rel="help" href="https://example.com/help" />
<script type="importmap">{ "imports": { "kit": "./kit/index.js" } }</script>
<script type="module" src="src/main.js"></script>
</head></html>`;

const WHOLE = {
    'index.html': PAGE,
    'dist/app.css': '',
    'kit/index.js': "export * from './menu.js';",
    'kit/menu.js': 'export const menu = 1;',
    'src/main.js': "import { menu } from 'kit';\nconst page = () => import('./page.js');",
    'src/page.js': '// import nothing from "./comment.js"',
};

function siteOf(t: TestContext, files: Record<string, string>): string {
    const site = mkdtempSync(join(tmpdir(), 'dekui-site-'));
    t.after(() => {
        rmSync(site, { recursive: true, force: true });
    });
    for (const [path, content] of Object.entries(files)) {
        mkdirSync(dirname(join(site, path)), { recursive: true });
        writeFileSync(join(site, path), content);
    }
    return site;
}

const without = (left: string): Record<string, string> =>
    Object.fromEntries(Object.entries(WHOLE).filter(([path]) => path !== left));

test('a site that holds all it loads lacks nothing', (t) => {
    assert.deepEqual(missingFiles(siteOf(t, WHOLE)), []);
});

test('each file that is left out is named, with the file that asks for it', (t) => {
    const lacking = (left: string): string[] => missingFiles(siteOf(t, without(left)));
    assert.deepEqual(lacking('dist/app.css'), ['index.html: dist/app.css']);
    assert.deepEqual(lacking('kit/index.js'), ['index.html: ./kit/index.js']);
    assert.deepEqual(lacking('kit/menu.js'), [join('kit', 'index.js') + ': ./menu.js']);
    assert.deepEqual(lacking('src/page.js'), [join('src', 'main.js') + ': ./page.js']);
});

test('a name that the page does not explain is missing too', (t) => {
    const files = { ...WHOLE, 'src/page.js': "import { sort } from 'tables';" };
    assert.deepEqual(missingFiles(siteOf(t, files)), [join('src', 'page.js') + ': tables']);
});
