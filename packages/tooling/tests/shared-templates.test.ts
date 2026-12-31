/**
 * The demo is where the shared files of an application are worked on, and the generator writes them
 * into a new one. A change to one of the two is made to the other, or the file is named here.
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { formatAs } from '../src/generate/format.util.ts';
import { sharedFiles } from '../src/generate/shared-templates.util.ts';

const demo = fileURLToPath(new URL('../../../apps/demo-hotel/src/shared/', import.meta.url));

/** By path from src/shared/, why the demo's file is not what a new application is given. */
const DIFFERENT_ON_PURPOSE: Readonly<Record<string, string>> = {
    'shared.text.ts': 'the demo has the words that its own modules share, such as Guest and Room',
    'view/constants/keys.constants.ts': 'the demo has keys for what only a hotel does: check in',
};

const unixLines = (code: string): string => code.replaceAll('\r\n', '\n');

test('a shared file of the generator is the same as the one the demo has', async () => {
    const differing: string[] = [];
    for (const [file, template] of Object.entries(sharedFiles)) {
        const path = `${demo}${file}`;
        assert.ok(existsSync(path), `the demo has no src/shared/${file}`);
        const written = await formatAs(path, template);
        if (unixLines(await readFile(path, 'utf8')) !== unixLines(written)) differing.push(file);
    }
    // A file that became equal again is taken off the list.
    assert.deepEqual(differing.sort(), Object.keys(DIFFERENT_ON_PURPOSE).sort());
});
