/**
 * The promise to whoever forks this: a generated page passes the check and its tests as it is,
 * without a change to packages/. It is made and checked in a folder of its own, not in apps/.
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join, relative, sep } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify, stripVTControlCharacters } from 'node:util';

import { layerViolations } from '../src/architecture.service.ts';
import { LINTED_FOLDERS } from '../src/constants/source-folders.constants.ts';
import { badFileNames } from '../src/file-names.util.ts';
import { differingNote } from '../src/generate/differing-shared.util.ts';
import { planApp, planComponent, planPage } from '../src/generate/generate.service.ts';
import { singular } from '../src/generate/names.util.ts';
import { ownFiles } from '../src/own-files.util.ts';

const exec = promisify(execFile);
const repository = fileURLToPath(new URL('../../../', import.meta.url));
const bin = join(repository, 'node_modules/.bin');
const CONTEXT = 'src/modules/housekeeping-bc';
let workspace = '';
let app = '';

/** Fails with what the tool printed. */
async function run(command: string, args: string[], cwd: string = repository): Promise<string> {
    // `node --test` sets this for the file it runs. A test run started with it skips every test and
    // exits 0.
    const env = { ...process.env, NODE_TEST_CONTEXT: undefined };
    try {
        const { stdout } = await exec(command, args, {
            cwd,
            env,
            shell: process.platform === 'win32',
        });
        return stdout;
    } catch (error) {
        const { stdout, stderr } = error as { stdout?: string; stderr?: string };
        assert.fail(`${command} ${args.join(' ')}\n${stdout ?? ''}${stderr ?? ''}`);
    }
}

before(async () => {
    workspace = await mkdtemp(join(repository, '.tmp-generator-'));
    app = join(workspace, 'apps/sample');
    await cp(join(repository, 'tsconfig.base.json'), join(workspace, 'tsconfig.base.json'));
    await (await planApp(workspace, 'sample')).write();
    const first = { context: 'housekeeping-bc', titleTh: 'แม่บ้าน' };
    await (await planPage(workspace, 'housekeepers', undefined, first)).write();
    // A second page of the same module, and a part of its screen.
    const second = { title: "Today's rounds" };
    await (await planPage(workspace, 'housekeepers', 'rounds', second)).write();
    await (await planPage(workspace, 'housekeepers', 'board', { isBlank: true })).write();
    await (await planComponent(workspace, 'housekeepers', 'round-card')).write();
    // What `pnpm install` does for a new application.
    await mkdir(join(app, 'node_modules/@dekui'), { recursive: true });
    for (const name of ['desktop-shell', 'tooling', 'ui-framework']) {
        await symlink(
            join(repository, 'packages', name),
            join(app, 'node_modules/@dekui', name),
            'junction',
        );
    }
});

after(async () => {
    await rm(workspace, { recursive: true, force: true });
});

test('a generated application compiles, its tests included', async () => {
    await run(join(bin, 'tsc'), ['-p', app]);
    await run(join(bin, 'tsc'), ['-p', join(app, 'tests')]);
    for (const part of ['src/shared', CONTEXT, `${CONTEXT}/tests`])
        await run(join(bin, 'tsc'), ['-p', join(app, part)]);
});

test('it passes lint, format, the file names and the layer rules', async () => {
    const files = `${app}/{src,mock,tests}/**/*.ts`;
    const styles = `${app}/styles/**/*.scss`;
    await run(join(bin, 'eslint'), ['--max-warnings', '0', files]);
    await run(join(bin, 'prettier'), ['--config', '.prettierrc.cjs', '--check', files, styles]);
    await run(join(bin, 'stylelint'), [styles]);
    assert.deepEqual(badFileNames(app, ['src', 'mock', 'tests']), []);
    assert.deepEqual(layerViolations(app), []);
});

test('its format and lint scripts take in the files that check does', async () => {
    const manifest: unknown = JSON.parse(await readFile(join(app, 'package.json'), 'utf8'));
    assert.ok(typeof manifest === 'object' && manifest !== null && 'scripts' in manifest);
    const { scripts } = manifest;
    assert.ok(typeof scripts === 'object' && scripts !== null);
    assert.ok('format' in scripts && typeof scripts.format === 'string');
    assert.ok('lint' in scripts && typeof scripts.lint === 'string');
    // As a package manager runs a script: in a shell, with the tools of the repository.
    const env = { ...process.env, PATH: `${bin}${delimiter}${process.env['PATH'] ?? ''}` };
    // CI has them print in colour.
    const printedBy = async (script: string): Promise<string> =>
        stripVTControlCharacters((await exec(script, { cwd: app, env, shell: true })).stdout);
    const slashed = (path: string): string => path.split(sep).join('/');
    // What check.command.ts lints and formats: its folders, without the workspaces inside.
    const checked = ownFiles(app, LINTED_FOLDERS)
        .map((file) => slashed(relative(app, file)))
        .sort();

    const formatted = await printedBy(scripts.format);
    const named = [...formatted.matchAll(/^(\S+\.(?:ts|s?css)) /gm)].map(([, path = '']) => path);
    assert.deepEqual([...new Set(named)].sort(), [...checked, 'styles/index.scss'].sort());

    const report: unknown = JSON.parse(await printedBy(`${scripts.lint} --format json`));
    assert.ok(Array.isArray(report));
    const linted = report.map((result: unknown) => {
        assert.ok(typeof result === 'object' && result !== null && 'filePath' in result);
        return slashed(relative(app, String(result.filePath)));
    });
    assert.deepEqual(linted.sort(), checked);
});

test('a new application says in both languages what it shows of its own', async () => {
    const mainOf = async (titleTh?: string): Promise<string> => {
        const plan = await planApp(workspace, 'front', 'Front desk', titleTh);
        return plan.read('apps/front/src/main.entry.ts');
    };
    const user = /fullname: locale === 'th' \? 'ผู้ใช้ในเครื่อง' : 'Local user'/;
    const named = await mainOf('เคาน์เตอร์');
    assert.match(named, /name: locale === 'th' \? 'เคาน์เตอร์' : 'Front desk',/);
    assert.match(named, user);
    // With no Thai title the English one stands in, as for a page.
    const unnamed = await mainOf();
    assert.match(unnamed, /name: 'Front desk',/);
    assert.match(unnamed, user);
});

test('its tests pass as written', async () => {
    for (const folder of [app, join(app, CONTEXT)]) {
        const args = ['--test', '--test-reporter=tap', 'tests/**/*.test.ts'];
        const printed = await run(process.execPath, args, folder);
        // A run that found or ran nothing exits 0 too.
        assert.match(printed, /^# pass [1-9]/m, folder);
    }
});

test('a context is a workspace that names what it uses, and the application names it', async () => {
    const context = await readFile(join(app, CONTEXT, 'package.json'), 'utf8');
    for (const part of ['"@sample/housekeeping-bc"', '"@sample/shared"'])
        assert.ok(context.includes(part), part);
    assert.match(context, /"typecheck": "tsc && tsc -p tests"/);
    const own = await readFile(join(app, 'package.json'), 'utf8');
    for (const name of ['housekeeping-bc', 'shared'])
        assert.ok(own.includes(`"@sample/${name}": "workspace:*"`), name);
    // A second page of the context changes neither.
    assert.equal(own.match(/housekeeping-bc/g)?.length, 1);
});

test('the pages are wired into the module and the registry', async () => {
    const module = await readFile(
        join(app, 'src/modules/housekeeping-bc/housekeepers/housekeepers.module.ts'),
        'utf8',
    );
    for (const part of [
        'HOUSEKEEPERS_ROUTES.list',
        'HOUSEKEEPERS_ROUTES.rounds',
        'RoundRepository',
    ]) {
        assert.ok(module.includes(part), part);
    }
    // A page arrives when it is opened: the manifest imports no presenter at the start.
    assert.match(
        module,
        /await import\('\.\/presenter\/rounds\.presenter\.ts'\)\)\.createRoundsPresenter\(ctx\)/,
    );
    assert.doesNotMatch(module, /^import .*presenter/m);
    const routes = await readFile(
        join(app, 'src/modules/housekeeping-bc/housekeepers/domain/constants/routes.constants.ts'),
        'utf8',
    );
    assert.match(routes, /list: 'housekeepers\.list'/);
    assert.match(routes, /rounds: 'housekeepers\.rounds'/);
    // Under access control a page that names no permission is closed: the route and its command do.
    const permissions = await readFile(
        join(
            app,
            'src/modules/housekeeping-bc/housekeepers/domain/constants/permissions.constants.ts',
        ),
        'utf8',
    );
    assert.match(permissions, /list: 'page:view_housekeepers'/);
    assert.match(permissions, /board: 'page:view_board'/);
    assert.equal(module.match(/permission: HOUSEKEEPERS_PERMISSIONS\.rounds\b/g)?.length, 2);
    const tables = await readFile(join(app, CONTEXT, 'mock/index.ts'), 'utf8');
    assert.match(tables, /type: 'housekeepers'[^]*type: 'rounds'/);
    // The second table of a context leaves the application as it is.
    const mock = await readFile(join(app, 'mock/index.ts'), 'utf8');
    assert.match(mock, /mockResources: IMockResource\[\] = \[\.\.\.housekeepingBc\]/);
    assert.equal(mock.match(/housekeepingBc/g)?.length, 2);
    const words = await readFile(
        join(app, 'src/modules/housekeeping-bc/housekeepers/housekeepers.text.ts'),
        'utf8',
    );
    assert.match(words, /Housekeepers: 'แม่บ้าน'/);
    const registry = await readFile(join(app, 'src/registry.config.ts'), 'utf8');
    assert.match(registry, /modules: IAppModule\[\] = \[housekeepers\]/);
});

test('the first page of a module is view/index.view.ts, its parts are in view/components/', () => {
    const view = join(app, 'src/modules/housekeeping-bc/housekeepers/view');
    for (const file of [
        'index.view.ts',
        'rounds.view.ts',
        'components/housekeeper-dialog.component.ts',
        'components/round-card.component.ts',
    ]) {
        assert.ok(existsSync(join(view, file)), file);
    }
});

test('each shape the generator writes stands in the folder of its kind, the services one growing', async () => {
    const module = join(app, 'src/modules/housekeeping-bc/housekeepers');
    for (const file of [
        'domain/models/housekeeper.model.ts',
        'domain/interfaces/housekeeper-draft.interface.ts',
        'domain/interfaces/housekeeper-form.interface.ts',
        'domain/usecases/housekeeper-form.usecase.ts',
        'infrastructure/dto/housekeeper-write.dto.ts',
        'view/interfaces/housekeepers-view.interface.ts',
        'view/interfaces/round-card.interface.ts',
    ]) {
        assert.ok(existsSync(join(module, file)), file);
    }
    const services = await readFile(
        join(module, 'interfaces/housekeepers-services.interface.ts'),
        'utf8',
    );
    assert.match(services, /interface IHousekeepersServices \{/);
    assert.match(services, /housekeepers: HousekeeperRepository;/);
    assert.match(services, /rounds: RoundRepository;/);
    const manifest = await readFile(join(module, 'housekeepers.module.ts'), 'utf8');
    assert.equal(manifest.match(/interface Services extends IHousekeepersServices/g)?.length, 1);
});

test('a generated record is checked before the repository hands it on', async () => {
    const module = join(app, 'src/modules/housekeeping-bc/housekeepers');
    const model = await readFile(join(module, 'domain/models/round.model.ts'), 'utf8');
    assert.match(model, /export const isRound: Guard<IRound> = guardOf<IRound>/);
    const repository = await readFile(
        join(module, 'infrastructure/repositories/round.repository.ts'),
        'utf8',
    );
    assert.match(repository, /findPage\(ROUNDS_PATH, isRound, /);
    // A table that grows is not read whole: a new page has no way to.
    assert.doesNotMatch(repository, /findAll/);
    assert.doesNotMatch(repository, /#api\.\w+</);
    const rules = await readFile(join(app, CONTEXT, 'tests/rounds.test.ts'), 'utf8');
    assert.match(rules, /assert\.equal\(isRound\(record\), true\)/);
});

test('each constant the generator writes stands in constants/', async () => {
    const module = join(app, 'src/modules/housekeeping-bc/housekeepers');
    const path = await readFile(
        join(module, 'infrastructure/constants/rounds-path.constants.ts'),
        'utf8',
    );
    assert.match(path, /export const ROUNDS_PATH = '\/rounds';/);
    const form = await readFile(
        join(module, 'view/constants/housekeeper-form.constants.ts'),
        'utf8',
    );
    assert.match(
        form,
        /export const HOUSEKEEPER_FORM: readonly IFormSection<IHousekeeperForm>\[\]/,
    );
    assert.ok(existsSync(join(app, 'src/shared/view/constants/keys.constants.ts')));
});

test('a generated list page asks the server for one page, through the paged list of the kit', async () => {
    const module = join(app, 'src/modules/housekeeping-bc/housekeepers');
    const presenter = await readFile(join(module, 'presenter/rounds.presenter.ts'), 'utf8');
    assert.match(
        presenter,
        /^import \{[^}]*\bcreatePagedList,[^}]*\} from '@dekui\/desktop-shell';$/m,
    );
    assert.match(presenter, /createPagedList\(\{/);
    assert.match(presenter, /rounds\.findListPage\(query, /);
    // The application holds no copy of its own, which a fix of the kit would not reach.
    assert.ok(!existsSync(join(app, 'src/shared/presenter/paged-list.util.ts')));
});

test('a generated list page gives its read up when a newer one is asked, or the page closes', async () => {
    const module = join(app, 'src/modules/housekeeping-bc/housekeepers');
    const presenter = await readFile(join(module, 'presenter/rounds.presenter.ts'), 'utf8');
    assert.match(
        presenter,
        /read: \(query, signal\) => rounds\.findListPage\(query, \{ signal \}\)/,
    );
    assert.match(presenter, /onClose: list\.close,/);
    const repository = await readFile(
        join(module, 'infrastructure/repositories/round.repository.ts'),
        'utf8',
    );
    assert.match(repository, /findPage\(ROUNDS_PATH, isRound, query, options\)/);
});

test('adding, changing and deleting have permissions, which the page and its table name', async () => {
    const module = join(app, 'src/modules/housekeeping-bc/housekeepers');
    const permissions = await readFile(
        join(module, 'domain/constants/permissions.constants.ts'),
        'utf8',
    );
    for (const part of [
        "create: 'housekeeper:create'",
        "update: 'housekeeper:update'",
        "delete: 'housekeeper:delete'",
        // A second page of the module is told apart by its record.
        "createRound: 'round:create'",
        "updateRound: 'round:update'",
        "deleteRound: 'round:delete'",
    ]) {
        assert.ok(permissions.includes(part), part);
    }
    // A blank page writes nothing.
    assert.doesNotMatch(permissions, /board:(create|update|delete)/);
    const presenter = await readFile(join(module, 'presenter/rounds.presenter.ts'), 'utf8');
    for (const part of [
        'ctx.isAllowed(HOUSEKEEPERS_PERMISSIONS.createRound)',
        'ctx.isAllowed(HOUSEKEEPERS_PERMISSIONS.updateRound)',
        'permission: HOUSEKEEPERS_PERMISSIONS.deleteRound',
    ]) {
        assert.ok(presenter.includes(part), part);
    }
    const tables = await readFile(join(app, CONTEXT, 'mock/index.ts'), 'utf8');
    assert.match(tables, /read: HOUSEKEEPERS_PERMISSIONS\.rounds,/);
    assert.match(tables, /delete: HOUSEKEEPERS_PERMISSIONS\.deleteRound,/);
    assert.equal(tables.match(/permissions\.constants\.ts/g)?.length, 1);
});

test('a blank page is a view and a presenter, without a table', async () => {
    const plan = await planPage(workspace, 'housekeepers', 'wall', { isBlank: true });
    assert.deepEqual(
        [...plan.files].filter(([, { action }]) => action === 'create').map(([path]) => path),
        [
            'apps/sample/src/modules/housekeeping-bc/housekeepers/view/wall.view.ts',
            'apps/sample/src/modules/housekeeping-bc/housekeepers/view/interfaces/wall-view.interface.ts',
            'apps/sample/src/modules/housekeeping-bc/housekeepers/presenter/wall.presenter.ts',
        ],
    );
});

test('a page that is already there is refused', async () => {
    await assert.rejects(planPage(workspace, 'housekeepers'), /already has/);
    // 'housekeepers.list' is taken by the module's first page, whatever the path of this one.
    await assert.rejects(
        planPage(workspace, 'housekeepers', 'list', { isBlank: true }),
        /already has the route/,
    );
    await assert.rejects(planPage(workspace, 'staff', 'staff', { app: 'none' }), /no app "none"/);
});

test('a new module says its context, and a module stands in one context only', async () => {
    await assert.rejects(planPage(workspace, 'staff'), /new module.*<context>-bc\/staff/);
    await assert.rejects(planPage(workspace, 'staff', 'staff', { context: 'staff' }), /-bc/);
    await assert.rejects(
        planPage(workspace, 'housekeepers', 'linen', { context: 'finance-bc' }),
        /is in housekeeping-bc/,
    );
});

test('a folder of apps/ without a registry is not an application', async () => {
    await mkdir(join(workspace, 'apps/storybook'));
    // Still one application, so --app may be left out.
    await planPage(workspace, 'staff', 'staff', { context: 'housekeeping-bc' });
    await assert.rejects(planPage(workspace, 'staff', 'staff', { app: 'storybook' }), /no app/);
    await assert.rejects(planApp(workspace, 'storybook'), /already exists/);
});

test('a shared file that differs is left as it is, and named with what is needed of it', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dekui-older-'));
    after(async () => {
        await rm(root, { recursive: true, force: true });
    });
    await (await planApp(root, 'sample')).write();
    const first = await planPage(root, 'staff', 'staff', { context: 'housekeeping-bc' });
    await first.write();
    assert.deepEqual(first.differing, []);
    // As the generator wrote them, they are as it would write them now.
    const unedited = await planPage(root, 'staff', 'rounds');
    assert.deepEqual(unedited.differing, []);
    assert.equal(differingNote(unedited.differing), '');

    // As an application generated earlier has it: no shape for the rows of a page, a search box
    // without its last argument, fewer keys, and words of its own.
    const shared = 'apps/sample/src/shared';
    const shownPage = `${shared}/view/interfaces/shown-page.interface.ts`;
    const searchBox = `${shared}/view/search-box.util.ts`;
    const keys = `${shared}/view/constants/keys.constants.ts`;
    const words = `${shared}/shared.text.ts`;
    await rm(join(root, shownPage));
    const older = 'export function connectSearch(): void {}\n';
    await writeFile(join(root, searchBox), older);
    await writeFile(join(root, keys), "export const KEYS = { add: 'Alt+N' } as const;\n");
    const own = await readFile(join(root, words), 'utf8');
    await writeFile(join(root, words), `${own}// Ours.\n`);

    const plan = await planPage(root, 'staff', 'rounds');
    const needs = new Map(plan.differing.map((file) => [file.path, file.needs]));
    assert.deepEqual([...needs.keys()].sort(), [keys, searchBox]);
    assert.deepEqual(needs.get(searchBox), [
        'function connectSearch<Row>(input: HTMLInputElement, grid: IDataGrid<Row>, ' +
            'onFilter: () => void, hold?: (event: KeyboardEvent) => boolean): void',
    ]);
    assert.deepEqual(needs.get(keys), ['KEYS with add, remove, yes, back']);
    const note = differingNote(plan.differing);
    for (const part of [searchBox, 'needed: function connectSearch<Row>(', 'KEYS with add']) {
        assert.ok(note.includes(part), note);
    }
    // Only what was missing is written.
    assert.equal(plan.files.get(shownPage)?.action, 'create');
    assert.ok(!plan.files.has(searchBox) && !plan.files.has(keys));
    await plan.write();
    assert.equal(await readFile(join(root, searchBox), 'utf8'), older);

    // A new module takes the shared words; a page without a table takes no key and no search box.
    const blank = await planPage(root, 'linen', 'linen', {
        context: 'housekeeping-bc',
        isBlank: true,
    });
    assert.deepEqual(
        blank.differing.map(({ path, needs }) => [path, needs]),
        [[words, ["COMMON_THAI with Cancel, Close, Delete, 'Next page', 'Previous page', Sort"]]],
    );
});

test('one record is named for one of a page', () => {
    assert.deepEqual(['housekeepers', 'categories', 'boxes', 'staff'].map(singular), [
        'housekeeper',
        'category',
        'box',
        'staff',
    ]);
});
