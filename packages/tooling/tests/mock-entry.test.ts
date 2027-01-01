/**
 * The mock stands in for a server, so an application that has a real one loads none of it: it is an
 * entry of its own, `@dekui/desktop-shell/mock`, and the main entry reaches no file of it.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { appFiles } from '../src/generate/app-templates.util.ts';
import { importsOf } from '../src/imports.util.ts';
import { IMPORT_MAP } from '../src/site/constants/site-files.constants.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const kit = resolve(root, 'packages/desktop-shell');
const MOCK_ENTRY = '@dekui/desktop-shell/mock';

/** Every file of the kit that `entry` loads, itself included: each import is followed. */
function reachedFrom(entry: string): string[] {
    const reached = new Set<string>();
    const follow = (file: string): void => {
        if (reached.has(file)) return;
        reached.add(file);
        for (const { from } of importsOf(file)) {
            if (from.startsWith('.')) follow(resolve(dirname(file), from));
        }
    };
    follow(resolve(kit, entry));
    return [...reached].map((file) => relative(kit, file).split(sep).join('/'));
}

/** The names of a page's import map, with the file each stands for. */
function namedIn(page: string): Record<string, unknown> {
    const [, source = '{}'] = IMPORT_MAP.exec(page) ?? [];
    const map: unknown = JSON.parse(source);
    assert.ok(typeof map === 'object' && map !== null && 'imports' in map);
    assert.ok(typeof map.imports === 'object' && map.imports !== null);
    return { ...map.imports };
}

test('the main entry of the kit reaches no file of the mock', () => {
    const reached = reachedFrom('src/index.ts');
    assert.ok(reached.length > 50, 'the imports of the entry were followed');
    assert.deepEqual(
        reached.filter((file) => file.startsWith('src/mock/')),
        [],
    );
});

test('the mock has an entry of its own, which the package names', () => {
    const reached = reachedFrom('src/mock/index.ts');
    assert.ok(reached.includes('src/mock/mock-server.service.ts'));
    const manifest: unknown = JSON.parse(readFileSync(resolve(kit, 'package.json'), 'utf8'));
    assert.ok(typeof manifest === 'object' && manifest !== null && 'exports' in manifest);
    assert.deepEqual(manifest.exports, {
        '.': { types: './dist/index.d.ts', default: './dist/index.js' },
        './mock': { types: './dist/mock/index.d.ts', default: './dist/mock/index.js' },
    });
});

test('the page of the demo, and the one a new application is given, name the entry of the mock', () => {
    const demo = readFileSync(resolve(root, 'apps/demo-hotel/index.html'), 'utf8');
    const generated = appFiles({ app: 'front-desk', title: 'Front desk' });
    for (const page of [demo, generated['index.html'] ?? '']) {
        const path = namedIn(page)[MOCK_ENTRY];
        assert.equal(path, './packages/desktop-shell/dist/mock/index.js');
    }
    assert.ok(existsSync(resolve(kit, 'src/mock/index.ts')));
});

test('a new application takes the mock from its own entry', () => {
    const generated = appFiles({ app: 'front-desk', title: 'Front desk' });
    assert.match(
        generated['src/main.entry.ts'] ?? '',
        /^import \{ createMockFetch \} from '@dekui\/desktop-shell\/mock';$/m,
    );
    assert.match(
        generated['mock/index.ts'] ?? '',
        /^import type \{ IMockResource \} from '@dekui\/desktop-shell\/mock';$/m,
    );
});
