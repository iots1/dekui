/** The CSS files are built with a theme's whole chain of "extends", as a page resolves it. */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);

test('a theme takes what the base of its base states', async (t) => {
    // The script reads and writes beside itself, so it runs from a copy with themes of its own.
    const root = await mkdtemp(join(tmpdir(), 'themes-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    for (const folder of ['scripts', 'src']) {
        const from = fileURLToPath(new URL(`../${folder}`, import.meta.url));
        await cp(from, join(root, folder), { recursive: true });
    }
    await mkdir(join(root, 'themes'));
    const files = {
        index: { default: 'base', themes: ['base', 'middle', 'top'] },
        base: { colorScheme: 'dark', tokens: { color: { text: 'white' }, space: { gap: 8 } } },
        middle: { extends: 'base', tokens: { color: { line: 'grey' } } },
        top: { extends: 'middle', tokens: { color: { text: 'silver' } } },
    };
    await writeFile(join(root, 'package.json'), '{ "type": "module" }');
    for (const [id, file] of Object.entries(files)) {
        await writeFile(join(root, 'themes', `${id}.json`), JSON.stringify(file));
    }

    await run(process.execPath, [join(root, 'scripts', 'build-themes.command.ts')]);

    assert.equal(
        await readFile(join(root, 'dist', 'themes', 'top.css'), 'utf8'),
        `[data-theme='top'] {
    color-scheme: dark;
    --color-text: silver;
    --color-line: grey;
    --space-gap: 8;
}
`,
    );
});
