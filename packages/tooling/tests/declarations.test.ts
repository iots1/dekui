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

test('a constant stands in constants/, which holds nothing else', async () => {
    const before = await found();
    await write(
        'src/constants/lease.constants.ts',
        "import { t } from '../x.text.ts';\n\nexport const MAX_MONTHS = 36;\nexport const NOTICE_DAYS = 30;\n",
    );
    await write('src/x.text.ts', "const THAI = { Yes: 'ใช่' };\n");
    await write(
        'src/c.util.ts',
        'const root = process.cwd();\nlet ROUNDS = 0;\nexport const rootOf = (): string => {\n    const LOCAL = root;\n    return LOCAL + String(ROUNDS++);\n};\n',
    );
    assert.deepEqual(await found(), before);

    await write(
        'src/d.util.ts',
        'const NOTICE_DAYS = 30;\nexport const MAX_MONTHS = 36, MIN_MONTHS = 1;\n',
    );
    await write(
        'src/constants/mixed.constants.ts',
        'export const LIMIT = 1;\nexport const twice = (n: number): number => n * 2;\n',
    );
    await write('src/stray.constants.ts', 'export const STRAY = 1;\n');
    const problems = (await found()).join('\n');
    assert.match(problems, /d\.util\.ts declares NOTICE_DAYS: .*in constants\//);
    assert.match(problems, /d\.util\.ts declares MIN_MONTHS/);
    assert.match(
        problems,
        /mixed\.constants\.ts holds constants in UPPER_SNAKE_CASE, and nothing else/,
    );
    assert.match(problems, /stray\.constants\.ts belongs in constants\//);
    assert.equal(problems.split('\n').length, before.length + 5, problems);
});
