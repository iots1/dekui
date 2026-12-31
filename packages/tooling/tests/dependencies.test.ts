/** The kit promises no runtime dependency: its two packages may need only each other. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// What a package manager installs for whoever uses a package.
const INSTALLED = ['dependencies', 'optionalDependencies', 'peerDependencies'];

function outsideOf(name: string): string[] {
    const file = new URL(`../../${name}/package.json`, import.meta.url);
    const manifest: unknown = JSON.parse(readFileSync(file, 'utf8'));
    assert.ok(typeof manifest === 'object' && manifest !== null);
    return Object.entries(manifest)
        .filter(([field]) => INSTALLED.includes(field))
        .flatMap(([, listed]: [string, unknown]) => {
            assert.ok(typeof listed === 'object' && listed !== null);
            return Object.entries(listed);
        })
        .filter(([, range]) => !String(range).startsWith('workspace:'))
        .map(([dependency]) => dependency);
}

test('desktop-shell and ui-framework have no runtime dependency', () => {
    for (const name of ['desktop-shell', 'ui-framework']) {
        assert.deepEqual(outsideOf(name), [], `packages/${name}/package.json`);
    }
});
