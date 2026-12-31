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

const found = (): string[] =>
    misplacedDeclarations(root).map((line) => line.replace(root, relative(root, root)));

test('each declaration in a file of its own passes, and so does what apps extend', async () => {
    await write('src/interfaces/room-tile.interface.ts', 'export interface IRoomTile {}\n');
    await write('src/interfaces/services.interface.ts', 'export interface Services {}\n');
    await write('src/types/tone.type.ts', "export type Tone = 'calm';\n");
    await write('src/a.util.ts', "declare module 'x' {\n    interface Y {}\n}\n");
    await write('tests/a.test.ts', 'interface Row {}\n');
    assert.deepEqual(found(), []);
});

test('a declaration elsewhere, a wrong name and a wrong folder are reported', async () => {
    await write('src/b.util.ts', 'interface Loose {}\nexport type Lost = string;\n');
    await write('src/interfaces/bare.interface.ts', 'export interface Bare {}\n');
    await write('src/pair.interface.ts', 'export interface IPair {}\n');
    const problems = found().join('\n');
    assert.match(problems, /b\.util\.ts declares Loose: .*in interfaces\//);
    assert.match(problems, /b\.util\.ts declares Lost: .*in types\//);
    assert.match(problems, /bare\.interface\.ts holds one interface, named IBare/);
    assert.match(problems, /pair\.interface\.ts belongs in interfaces\//);
    assert.equal(problems.split('\n').length, 4, problems);
});

test('a constant stands in constants/, which holds nothing else', async () => {
    const before = found();
    await write(
        'src/constants/lease.constants.ts',
        "import { t } from '../x.text.ts';\n\nexport const MAX_MONTHS = 36;\nexport const NOTICE_DAYS = 30;\n",
    );
    await write('src/x.text.ts', "const THAI = { Yes: 'ใช่' };\n");
    await write(
        'src/c.util.ts',
        'const root = process.cwd();\nlet ROUNDS = 0;\nexport const rootOf = (): string => {\n    const LOCAL = root;\n    return LOCAL + String(ROUNDS++);\n};\n',
    );
    assert.deepEqual(found(), before);

    await write(
        'src/d.util.ts',
        'const NOTICE_DAYS = 30;\nexport const MAX_MONTHS = 36, MIN_MONTHS = 1;\n',
    );
    await write(
        'src/constants/mixed.constants.ts',
        'export const LIMIT = 1;\nexport const twice = (n: number): number => n * 2;\n',
    );
    await write('src/stray.constants.ts', 'export const STRAY = 1;\n');
    const problems = found().join('\n');
    assert.match(problems, /d\.util\.ts declares NOTICE_DAYS: .*in constants\//);
    assert.match(problems, /d\.util\.ts declares MIN_MONTHS/);
    assert.match(
        problems,
        /mixed\.constants\.ts holds constants in UPPER_SNAKE_CASE, and nothing else/,
    );
    assert.match(problems, /stray\.constants\.ts belongs in constants\//);
    assert.equal(problems.split('\n').length, before.length + 5, problems);
});

test('a constant that is an object, an array, a Map or a Set is readonly in its type', async () => {
    const before = found();
    await write(
        'src/constants/frozen.constants.ts',
        [
            "export const BY_CONST = { day: 'Day' } as const;",
            "export const ARRAY_BY_CONST = ['a'] as const;",
            "export const BEFORE_SATISFIES = ['a'] as const satisfies readonly string[];",
            "export const IN_PARENTHESES = ({ day: 'Day' } as const);",
            "export const ARRAY_TYPE: readonly string[] = ['a'];",
            "export const TUPLE_TYPE: readonly [string, number] = ['a', 1];",
            "export const WRAPPED: Readonly<Record<string, string>> = { day: 'Day' };",
            "export const GENERIC: ReadonlyArray<string> = ['a'];",
            "export const LOOKUP: ReadonlyMap<string, number> = new Map([['a', 1]]);",
            "export const MEMBERS: ReadonlySet<string> = new Set(['a']);",
            'export const PATTERN = /a/;',
            'export const LIMIT = -1;',
            'export const TYPED_PATTERN: RegExp = /a/;',
            'export const TYPED_LIMIT: number = 1;',
            "export const TYPED_PARTS: string[] = 'a'.split('');",
            "export const LABEL = 'a';",
            'export const JOINED = `${LABEL}b`;',
            "export const PARTS = LABEL.split('');",
            "export const WHEN = new Date('2027-01-01');",
            '',
        ].join('\n'),
    );
    assert.deepEqual(found(), before);

    await write(
        'src/constants/loose.constants.ts',
        [
            "export const BARE_OBJECT = { day: 'Day' };",
            "export const BARE_ARRAY = ['a'];",
            "export const PLAIN_RECORD: Record<string, string> = { day: 'Day' };",
            "export const PLAIN_ARRAY: string[] = ['a'];",
            "export const GENERIC_ARRAY: Array<string> = ['a'];",
            "export const ONLY_SATISFIES = { day: 'Day' } satisfies Readonly<Record<string, string>>;",
            "export const BARE_MAP = new Map([['a', 1]]);",
            "export const PLAIN_SET: Set<string> = new Set(['a']);",
            "export const OTHER_AS = (['a'] as string[]) satisfies string[];",
            "export const WIDENED: Record<string, string> = { day: 'Day' } as const;",
            '',
        ].join('\n'),
    );
    const problems = found().filter((line) => line.includes('loose.constants.ts'));
    const all = problems.join('\n');
    assert.match(all, /BARE_OBJECT can be changed: write `as const`, or type it `Readonly<…>`/);
    assert.match(all, /BARE_ARRAY can be changed: write `as const`, or type it `readonly T\[\]`/);
    assert.match(all, /PLAIN_RECORD can be changed/);
    assert.match(all, /PLAIN_ARRAY can be changed/);
    assert.match(all, /GENERIC_ARRAY can be changed/);
    assert.match(all, /ONLY_SATISFIES can be changed/);
    assert.match(all, /BARE_MAP can be changed: type it `ReadonlyMap<K, V>`/);
    assert.match(all, /PLAIN_SET can be changed: type it `ReadonlySet<T>`/);
    assert.match(all, /OTHER_AS can be changed/);
    // `as const` is there already: the annotation is what has to change.
    assert.match(all, /WIDENED can be changed: type it `Readonly<…>`/);
    assert.match(all, /PLAIN_ARRAY can be changed: type it `readonly T\[\]`/);
    assert.equal(problems.length, 10, all);
});
