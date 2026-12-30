import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';

import { repeatedStyles } from '../src/repeated-styles.util.ts';

const made: string[] = [];

after(() => Promise.all(made.map((folder) => rm(folder, { recursive: true, force: true }))));

async function packageWith(files: Record<string, string>): Promise<string> {
    const root = await mkdtemp(join(tmpdir(), 'dekui-styles-'));
    made.push(root);
    for (const [name, text] of Object.entries(files)) {
        await mkdir(dirname(join(root, name)), { recursive: true });
        await writeFile(join(root, name), text);
    }
    return root;
}

test('a value written in three rules is reported with where it stands', async () => {
    const root = await packageWith({
        'styles/index.scss': '.a { border: 1px solid red; }\n.b {\n    border-top: 1px solid;\n}\n',
        'styles/_more.scss': '.c { border-left: 1px solid; }\n',
    });
    const [problem = '', ...others] = await repeatedStyles(root);
    assert.deepEqual(others, []);
    assert.match(problem, /^border: 1px /);
    assert.match(problem, /_more\.scss:1, .*index\.scss:1, .*index\.scss:3/);
});

test('two places are allowed, and so is three times in one rule', async () => {
    const root = await packageWith({
        'styles/index.scss':
            '.a { gap: 2px; }\n.b { gap: 2px; }\n.c { margin: 4px; margin-top: 4px; margin-left: 4px; }\n',
    });
    assert.deepEqual(await repeatedStyles(root), []);
});

test('one number used for different things is not one value', async () => {
    const root = await packageWith({
        'styles/index.scss': '.a { width: 3px; }\n.b { outline: 3px solid; }\n.c { gap: 3px; }\n',
    });
    assert.deepEqual(await repeatedStyles(root), []);
});

test('weights and opacities count, tokens, zero, shares and comments do not', async () => {
    const rules = ['a', 'b', 'c'].map(
        (name) =>
            `.${name} {\n    // font-size: 9px;\n    font-weight: 600;\n    opacity: 0.35;\n` +
            '    margin: 0 var(--space-sm);\n    width: 100%;\n    top: 0px;\n}\n',
    );
    const root = await packageWith({ 'styles/index.scss': rules.join('') });
    const found = (await repeatedStyles(root)).map((line) => line.split(' is ')[0]);
    assert.deepEqual(found, ['font-weight: 600', 'opacity: 0.35']);
});

test('a package without styles has nothing to report', async () => {
    assert.deepEqual(await repeatedStyles(await packageWith({ 'src/index.ts': '' })), []);
});
