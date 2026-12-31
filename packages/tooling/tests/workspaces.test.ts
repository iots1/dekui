/** An application whose contexts are workspaces: what belongs to whom, and what each has to name. */
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { after, before, test } from 'node:test';

import { withDependency, workspaceFiles } from '../src/generate/workspace-templates.util.ts';
import { filesIn } from '../src/imports.util.ts';
import { nestedWorkspaces, ownFiles, workspaceOf } from '../src/own-files.util.ts';
import { unnamedLinks } from '../src/workspace-links.util.ts';

const ROOMS = 'src/modules/property-bc';
const STAYS = 'src/modules/stay-bc';
let app = '';

async function write(path: string, content: string): Promise<void> {
    await mkdir(dirname(join(app, path)), { recursive: true });
    await writeFile(join(app, path), content);
}

const names = (files: string[]): string[] =>
    files.map((file) => relative(app, file).replaceAll('\\', '/')).sort();

before(async () => {
    app = await mkdtemp(join(tmpdir(), 'workspaces-'));
    await write('package.json', '{ "name": "app" }');
    await write('src/main.entry.ts', '');
    await write(`${ROOMS}/package.json`, '{ "name": "@app/property-bc" }');
    await write(`${ROOMS}/rooms/domain/room.model.ts`, 'export const a = 1;');
    await write(`${STAYS}/package.json`, '{ "name": "@app/stay-bc" }');
    await write(
        `${STAYS}/stays/domain/stay.model.ts`,
        "import { a } from '../../../property-bc/rooms/domain/room.model.ts';",
    );
    // As pnpm links them: a walk that follows the link goes round for ever.
    await mkdir(join(app, STAYS, 'node_modules/@app'), { recursive: true });
    await symlink(join(app, 'src'), join(app, STAYS, 'node_modules/@app/loop'), 'junction');
});

after(async () => {
    await rm(app, { recursive: true, force: true });
});

test('a walk does not go into node_modules', () => {
    assert.deepEqual(names(filesIn(join(app, STAYS))), [`${STAYS}/stays/domain/stay.model.ts`]);
});

test('an application leaves out the workspaces inside it, unless it is asked for all', () => {
    assert.deepEqual(nestedWorkspaces(app), [ROOMS, STAYS]);
    assert.deepEqual(names(ownFiles(app, ['src', 'missing'])), ['src/main.entry.ts']);
    assert.equal(ownFiles(app, ['src'], []).length, 3);
});

test('a file belongs to the nearest workspace above it, the application at the furthest', () => {
    assert.equal(
        workspaceOf(join(app, STAYS, 'stays/domain/stay.model.ts'), app),
        join(app, STAYS),
    );
    assert.equal(workspaceOf(join(app, 'src/main.entry.ts'), app), app);
});

test('an import of another workspace that package.json does not name is reported', async () => {
    const [problem = '', ...others] = unnamedLinks(app).filter((line) => line.startsWith(STAYS));
    assert.match(problem, /stay\.model\.ts imports .*name @app\/property-bc/);
    assert.deepEqual(others, []);
    await write(
        `${STAYS}/package.json`,
        '{ "name": "@app/stay-bc", "dependencies": { "@app/property-bc": "workspace:*" } }',
    );
    assert.deepEqual(unnamedLinks(app), []);
});

test('a workspace sees the manifests of the contexts it uses, from wherever it stands', () => {
    const part = { app: 'app', uses: ['property-bc', 'shared'] };
    const context = workspaceFiles({ ...part, name: 'stay-bc', folder: STAYS });
    assert.match(context['tsconfig.json'] ?? '', /"\.\.\/property-bc\/\*\/\*\.module\.ts"/);
    const facades = workspaceFiles({ ...part, name: 'operations', folder: 'src/operations' });
    assert.match(facades['tsconfig.json'] ?? '', /"\.\.\/modules\/property-bc\/\*/);
    assert.match(facades['tsconfig.json'] ?? '', /"\.\.\/\.\.\/\.\.\/\.\.\/tsconfig\.base\.json"/);
});

test('a dependency is added once, in the order of the alphabet', () => {
    const once = withDependency('{ "name": "app", "dependencies": { "b": "1" } }', '@app/a');
    assert.equal(withDependency(once, '@app/a'), once);
    assert.ok(once.indexOf('@app/a') < once.indexOf('"b"'));
});
