import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { after, test } from 'node:test';

import { misplacedDeclarations } from '../src/declarations.util.ts';

const root = await mkdtemp(join(tmpdir(), 'declarations-'));
after(() => rm(root, { recursive: true, force: true }));

async function write(path: string, code: string): Promise<void> {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), code);
}

const found = async (): Promise<string[]> =>
    (await misplacedDeclarations(root)).map((line) => line.replace(root, relative(root, root)));

test('each declaration in a file of its own passes, and so does what apps extend', async () => {
    await write('src/interfaces/room-tile.interface.ts', 'export interface IRoomTile {}\n');
    await write('src/interfaces/services.interface.ts', 'export interface Services {}\n');
    await write('src/types/tone.type.ts', "export type Tone = 'calm';\n");
    await write('src/a.util.ts', "declare module 'x' {\n    interface Y {}\n}\n");
    await write('tests/a.test.ts', 'interface Row {}\n');
    assert.deepEqual(await found(), []);
});

test('a declaration elsewhere, a wrong name and a wrong folder are reported', async () => {
    await write('src/b.util.ts', 'interface Loose {}\nexport type Lost = string;\n');
    await write('src/interfaces/bare.interface.ts', 'export interface Bare {}\n');
    await write('src/pair.interface.ts', 'export interface IPair {}\n');
    const problems = (await found()).join('\n');
    assert.match(problems, /b\.util\.ts declares Loose: .*in interfaces\//);
    assert.match(problems, /b\.util\.ts declares Lost: .*in types\//);
    assert.match(problems, /bare\.interface\.ts holds one interface, named IBare/);
    assert.match(problems, /pair\.interface\.ts belongs in interfaces\//);
    assert.equal(problems.split('\n').length, 4, problems);
});
