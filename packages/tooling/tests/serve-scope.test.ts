/** The dev server reads nothing outside what it serves, and answers only this computer. */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { after, test } from 'node:test';

import { isLocalHost } from '../src/site/local-host.util.ts';
import { fileFor } from '../src/site/served-file.util.ts';

const workspace = mkdtempSync(join(tmpdir(), 'dekui-serve-'));
after(() => {
    rmSync(workspace, { recursive: true, force: true });
});

for (const path of [
    'package.json',
    '.git/config',
    'docs/design/private/auth.sql',
    'packages/.env',
    'packages/desktop-shell/src/index.ts',
    'packages/ui-framework/themes/index.json',
    'apps/demo/index.html',
    'apps/demo/src/main.entry.ts',
    'apps/demo/.env',
    'apps/demo-private/notes.txt',
    'dist/site/index.html',
    'dist/site/packages/ui-framework/themes/index.json',
]) {
    mkdirSync(join(workspace, dirname(path)), { recursive: true });
    writeFileSync(join(workspace, path), path);
}

// Without the last separator, so that fileFor has to add it.
const project = join(workspace, 'apps', 'demo');
const packages = join(workspace, 'packages');
const site = join(workspace, 'dist', 'site');

const up = '..%2f'.repeat(20);

test('a URL does not reach outside the folders that are served', () => {
    for (const url of [
        `/${up}etc%2fpasswd`,
        `/packages/${up}etc%2fpasswd`,
        '/packages/..%2f.git%2fconfig',
        '/.git/config',
        '/packages/..%2fpackage.json',
        '/packages/..%2fdocs%2fdesign%2fprivate%2fauth.sql',
        '/packages/..%2fapps%2fdemo%2findex.html',
        '/..%2fdemo-private%2fnotes.txt',
        '/.env',
        '/packages/.env',
    ]) {
        assert.throws(() => fileFor(url, project, packages), url);
    }
});

test('a malformed URL is refused', () => {
    assert.throws(() => fileFor('/%', project, packages));
    assert.throws(() => fileFor('/%00', project, packages));
});

test('the application and the packages are served', () => {
    const served = [
        ['/', join(project, 'index.html')],
        ['/?page=2', join(project, 'index.html')],
        ['/src/main.entry.ts', join(project, 'src', 'main.entry.ts')],
        ['/packages/desktop-shell/src/index.ts', `${packages}/desktop-shell/src/index.ts`],
        ['/packages/ui-framework/themes/index.json', `${packages}/ui-framework/themes/index.json`],
    ] as const;
    for (const [url, file] of served) {
        assert.equal(fileFor(url, project, packages), file.split('/').join(sep), url);
    }
});

test('a built folder serves its own copy of the packages', () => {
    const url = '/packages/ui-framework/themes/index.json';
    assert.equal(fileFor(url, site, null), join(site, url));
    assert.throws(() => fileFor('/packages/desktop-shell/src/index.ts', site, null));
    assert.throws(() => fileFor('/packages/..%2f..%2f..%2fpackage.json', site, null));
});

test('a request that names this computer is answered', () => {
    for (const host of [
        'localhost',
        'localhost:5180',
        'LocalHost:80',
        '127.0.0.1',
        '127.0.0.1:5191',
        '[::1]',
        '[::1]:5180',
    ]) {
        assert.equal(isLocalHost(host), true, host);
    }
});

test('a request that names another host is refused', () => {
    for (const host of [
        undefined,
        '',
        'evil.example',
        'evil.example:5180',
        'localhost.evil.example',
        '127.0.0.1.evil.example',
        'evil.localhost',
        '127x0x0x1',
        '::1',
        'localhost:',
        'localhost:port',
        'localhost:5180:1',
        'localhost@evil.example',
        'evil.example@localhost',
        'localhost/path',
        ' localhost',
        'localhost, evil.example',
    ]) {
        assert.equal(isLocalHost(host), false, String(host));
    }
});
