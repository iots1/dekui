/**
 * A built page names the scripts it loads before it runs, so that a browser asks for them at once
 * and not level by level. One that is left out is only slower, and nothing else says so.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

import { importsIn } from '../src/imports.util.ts';
import { loadedWith, withPreloads } from '../src/site/preloads.util.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));

const PAGE = `<html><head>
    <link rel="stylesheet" href="f/dist/app.css" />
    <script type="importmap">
        { "imports": { "kit": "./f/kit/index.js", "far": "https://example.com/far.js" } }
    </script>
    <script type="module" src="f/src/main.entry.js"></script>
</head></html>`;

const SITE = {
    'f/src/main.entry.js': `import { start } from 'kit';
        import { registry } from './registry.js';
        import 'far';
        import 'nowhere';
        const page = () => import('./pages/guests.js');`,
    'f/src/registry.js': "export * from './modules/rooms.js';\nimport './main.entry.js';",
    'f/src/modules/rooms.js':
        "import { h } from 'kit';\nimport '../gone.js';\nimport '../rooms.css';",
    'f/src/rooms.css': '',
    'f/src/pages/guests.js': "import './guest-form.js';\nimport '../registry.js';",
    'f/src/pages/guest-form.js': '',
    'f/kit/index.js': "export { h } from './dom.js';\nexport { start } from './start.js';",
    'f/kit/dom.js': '',
    'f/kit/start.js': "import { h } from './dom.js';",
    'f/kit/unused.js': '',
};

function siteOf(t: TestContext, files: Record<string, string>): string {
    const site = mkdtempSync(join(tmpdir(), 'dekui-preloads-'));
    t.after(() => {
        rmSync(site, { recursive: true, force: true });
    });
    for (const [path, content] of Object.entries(files)) {
        mkdirSync(dirname(join(site, path)), { recursive: true });
        writeFileSync(join(site, path), content);
    }
    return site;
}

test('an import() is told from an import', () => {
    const code = "import { a } from './a.js';\nexport * from './b.js';\nvoid import('./c.js');";
    assert.deepEqual(
        importsIn('main.js', code).map(({ from, isOnDemand }) => [from, isOnDemand]),
        [
            ['./a.js', false],
            ['./b.js', false],
            ['./c.js', true],
        ],
    );
});

test('what a page loads before it runs is every script its own reaches, the nearest first', (t) => {
    assert.deepEqual(loadedWith(siteOf(t, SITE), PAGE), [
        'f/kit/index.js',
        'f/src/registry.js',
        'f/kit/dom.js',
        'f/kit/start.js',
        'f/src/modules/rooms.js',
    ]);
});

test('a script that only an import() reaches is not loaded before the page runs', (t) => {
    const loaded = loadedWith(siteOf(t, SITE), PAGE);
    assert.ok(!loaded.includes('f/src/pages/guests.js'));
    assert.ok(!loaded.includes('f/src/pages/guest-form.js'));
    // Once an import reaches it as well, it is.
    const site = siteOf(t, { ...SITE, 'f/kit/dom.js': "import '../src/pages/guest-form.js';" });
    assert.ok(loadedWith(site, PAGE).includes('f/src/pages/guest-form.js'));
});

test('a page with no script of its own, or one that is not there, loads nothing before it runs', (t) => {
    assert.deepEqual(loadedWith(siteOf(t, SITE), '<html><head></head></html>'), []);
    const others = Object.entries(SITE).filter(([path]) => path !== 'f/src/main.entry.js');
    assert.deepEqual(loadedWith(siteOf(t, Object.fromEntries(others)), PAGE), []);
});

test('each script is named in a link before the one the page starts with, as that is indented', () => {
    const page = withPreloads(PAGE, ['f/kit/index.js', 'f/src/registry.js']);
    assert.ok(
        page.includes(`    </script>
    <link rel="modulepreload" href="f/kit/index.js" />
    <link rel="modulepreload" href="f/src/registry.js" />
    <script type="module" src="f/src/main.entry.js"></script>
</head>`),
    );
    assert.equal(page.replaceAll(/ *<link rel="modulepreload"[^>]*>\n/g, ''), PAGE);
    assert.equal(withPreloads(PAGE, []), PAGE);
});

test('a page with nowhere to put the links stops the build', () => {
    const page = PAGE.replace('type="module" ', '');
    assert.throws(() => withPreloads(page, ['f/kit/index.js']), /no <script type="module"/);
});

test('a name that would end the link stops the build', () => {
    for (const file of ['f/a".js', 'f/a b.js', 'f/a&b.js', 'f/<a>.js']) {
        assert.throws(() => withPreloads(PAGE, [file]), /cannot stand in a link/, file);
    }
});

test('the page of the demo takes its links after its import map', () => {
    const source = readFileSync(join(root, 'apps/demo-hotel/index.html'), 'utf8');
    const page = withPreloads(source, ['packages/desktop-shell/dist/index.js']);
    const at = (text: string): number => page.indexOf(text);
    const link = at('<link rel="modulepreload" href="packages/desktop-shell/dist/index.js" />');
    assert.ok(at('<script type="importmap">') !== -1);
    assert.ok(at('<script type="importmap">') < link);
    assert.ok(link < at('<script type="module"'));
});
