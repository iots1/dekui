/** Works out what a command writes; writing it is a separate step, so --dry-run is the same run. */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { MODULES_FOLDER } from '../constants/placement.constants.ts';
import { isContext } from '../placement.util.ts';
import * as appTemplates from './app-templates.util.ts';
import { APPS_FOLDER, KEEP_FILE, REGISTRY_PATH } from './constants/app-layout.constants.ts';
import { COMMON_WORDS, PAGE_WORDS } from './constants/words.constants.ts';
import { differingShared } from './differing-shared.util.ts';
import { formatAs } from './format.util.ts';
import type { IDifferingFile } from './interfaces/differing-file.interface.ts';
import type { IModuleAt } from './interfaces/module-at.interface.ts';
import type { IPageNames } from './interfaces/page-names.interface.ts';
import type { IPageOptions } from './interfaces/page-options.interface.ts';
import type { IWorkspaceOptions } from './interfaces/workspace-options.interface.ts';
import {
    addImport,
    addMember,
    addService,
    addToConst,
    addToProperty,
    describeManifest,
    keysOfConst,
} from './manifest.util.ts';
import {
    assertKebab,
    camel,
    CliError,
    pascal,
    screaming,
    sentence,
    singular,
    snake,
} from './names.util.ts';
import * as templates from './page-templates.util.ts';
import { sharedFiles } from './shared-templates.util.ts';
import type { PlannedFile } from './types/planned-file.type.ts';
import {
    testsConfig,
    withDependency,
    withTests,
    workspaceFiles,
    workspaceName,
} from './workspace-templates.util.ts';

/** A single-quoted JS string, so a title may hold a quote. */
const quote = (text: string): string => `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;

export class Plan {
    readonly #root: string;
    /** By path, from the root of the workspace. */
    readonly files: Map<string, PlannedFile> = new Map<string, PlannedFile>();
    /** Files of shared/ that are not written again, though the new page was made for newer ones. */
    readonly differing: IDifferingFile[] = [];

    constructor(root: string) {
        this.#root = root;
    }

    exists(path: string): boolean {
        return existsSync(join(this.#root, path));
    }

    async read(path: string): Promise<string> {
        const planned = this.files.get(path);
        if (planned !== undefined && planned.action !== 'delete') return planned.content;
        return readFile(join(this.#root, path), 'utf8');
    }

    create(path: string, content: string): void {
        if (this.exists(path)) throw new CliError(`${path} already exists; nothing was written`);
        this.files.set(path, { action: 'create', content });
    }

    async update(path: string, change: (code: string) => string): Promise<void> {
        const content = change(await this.read(path));
        const action = this.files.get(path)?.action === 'create' ? 'create' : 'update';
        this.files.set(path, { action, content });
    }

    delete(path: string): void {
        if (this.exists(path)) this.files.set(path, { action: 'delete' });
    }

    async formatted(): Promise<this> {
        for (const [path, file] of this.files) {
            if (file.action === 'delete' || !/\.(ts|json|html|scss)$/.test(path)) continue;
            file.content = await formatAs(path, file.content);
        }
        return this;
    }

    async write(): Promise<void> {
        for (const [path, file] of this.files) {
            const target = join(this.#root, path);
            if (file.action === 'delete') {
                await rm(target);
                continue;
            }
            await mkdir(dirname(target), { recursive: true });
            await writeFile(target, file.content);
        }
    }
}

/** The desktop applications: apps/ also holds tools, such as Storybook, that have no registry. */
export async function appsIn(root: string): Promise<string[]> {
    const entries = await readdir(join(root, APPS_FOLDER), { withFileTypes: true }).catch(() => []);
    return entries
        .filter(
            (entry) =>
                entry.isDirectory() &&
                existsSync(join(root, APPS_FOLDER, entry.name, REGISTRY_PATH)),
        )
        .map((entry) => entry.name);
}

/** The app that was named, or the only one there is. */
async function appFolder(root: string, app: string | undefined): Promise<string> {
    const apps = await appsIn(root);
    const [only, ...more] = apps;
    if (app === undefined && only !== undefined && more.length === 0)
        return `${APPS_FOLDER}/${only}`;
    if (app !== undefined && apps.includes(app)) return `${APPS_FOLDER}/${app}`;
    const known = apps.length === 0 ? 'there is none' : apps.join(', ');
    throw new CliError(
        app === undefined
            ? `Say which app with --app (${known}). Create one with: pnpm gen app <name>`
            : `There is no app "${app}" (${known}). Create it with: pnpm gen app ${app}`,
    );
}

/** Makes a part of the application a workspace, unless it is one, and has the application name it. */
async function planWorkspace(
    plan: Plan,
    folder: string,
    part: Omit<IWorkspaceOptions, 'app'>,
): Promise<void> {
    const app = folder.slice(APPS_FOLDER.length + 1);
    const at = `${folder}/${part.folder}`;
    if (plan.exists(`${at}/package.json`)) return;
    for (const [path, content] of Object.entries(workspaceFiles({ app, ...part })))
        plan.create(`${at}/${path}`, content);
    await plan.update(`${folder}/package.json`, (code) =>
        withDependency(code, workspaceName(app, part.name)),
    );
}

export async function planApp(
    root: string,
    app: string,
    title: string = sentence(app),
    titleTh?: string,
): Promise<Plan> {
    assertKebab(app, 'The app name');
    if (existsSync(join(root, APPS_FOLDER, app)))
        throw new CliError(`The app "${app}" already exists`);
    const plan = new Plan(root);
    const files = appTemplates.appFiles({ app, title, titleTh });
    for (const [path, content] of Object.entries(files)) {
        plan.create(`${APPS_FOLDER}/${app}/${path}`, content);
    }
    return plan.formatted();
}

async function foldersIn(path: string): Promise<string[]> {
    const entries = await readdir(path, { withFileTypes: true }).catch(() => []);
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
}

async function modulesIn(root: string, folder: string): Promise<IModuleAt[]> {
    const modules = join(root, folder, MODULES_FOLDER);
    const found = await Promise.all(
        (await foldersIn(modules)).map(async (context) =>
            (await foldersIn(join(modules, context)))
                // Beside its modules a context has tests/ and node_modules/.
                .filter((module) =>
                    existsSync(join(modules, context, module, `${module}.module.ts`)),
                )
                .map((module) => ({ context, module })),
        ),
    );
    return found.flat();
}

const baseOf = (folder: string, { context, module }: IModuleAt): string =>
    `${folder}/${MODULES_FOLDER}/${context}/${module}`;

const manifestOf = (folder: string, at: IModuleAt): string =>
    `${baseOf(folder, at)}/${at.module}.module.ts`;

/** Where a module is, or where a new one goes: a module name stands in one context only. */
function placeOf(modules: IModuleAt[], module: string, context: string | undefined): IModuleAt {
    const known = modules.find((at) => at.module === module);
    if (known !== undefined) {
        if (context === undefined || context === known.context) return known;
        throw new CliError(`The module "${module}" is in ${known.context}, not in ${context}`);
    }
    if (context === undefined) {
        throw new CliError(
            `"${module}" is a new module, so say which bounded context owns it: <context>-bc/${module}`,
        );
    }
    assertKebab(context, 'The context name');
    if (!isContext(context)) throw new CliError(`A context is named <name>-bc, got "${context}"`);
    return { context, module };
}

async function refuseClashes(
    plan: Plan,
    modules: IModuleAt[],
    folder: string,
    { path, key }: { path: string; key: string | null },
): Promise<void> {
    for (const at of modules) {
        const { module } = at;
        const manifest = describeManifest(await plan.read(manifestOf(folder, at)));
        // Services of every module share one object, so a second one would replace the first.
        if (key !== null && manifest.services.includes(key)) {
            throw new CliError(`The module "${module}" already has a service "${key}"`);
        }
        if (manifest.routes.some((route) => route.path === path)) {
            throw new CliError(`The module "${module}" already has the route "${path}"`);
        }
    }
}

export async function planPage(
    root: string,
    module: string,
    page: string = module,
    options: IPageOptions = {},
): Promise<Plan> {
    assertKebab(module, 'The module name');
    assertKebab(page, 'The page name');
    const record = assertKebab(options.record ?? singular(page), 'The record name');
    const folder = await appFolder(root, options.app);
    const title = options.title ?? sentence(page);
    const isBlank = options.isBlank === true;
    const modules = await modulesIn(root, folder);
    const at = placeOf(modules, module, options.context);
    const plan = new Plan(root);
    // The first page of a module has the plain names; a later one is told apart by its record.
    const writeOf = page === module ? '' : pascal(record);
    const names: IPageNames = {
        context: at.context,
        module,
        page,
        viewName: plan.exists(`${baseOf(folder, at)}/view/index.view.ts`) ? page : 'index',
        record,
        title: quote(title),
        Page: pascal(page),
        Record: pascal(record),
        serviceKey: camel(page),
        route: `${module}.${page === module ? 'list' : page}`,
        routes: `${screaming(module)}_ROUTES`,
        routeKey: page === module ? 'list' : camel(page),
        permissions: `${screaming(module)}_PERMISSIONS`,
        permission: `page:view_${snake(page)}`,
        createKey: `create${writeOf}`,
        updateKey: `update${writeOf}`,
        deleteKey: `delete${writeOf}`,
    };
    await refuseClashes(plan, modules, folder, {
        path: page,
        key: isBlank ? null : names.serviceKey,
    });

    const base = baseOf(folder, at);
    await planWorkspace(plan, folder, {
        name: 'shared',
        folder: 'src/shared',
        uses: [],
    });
    await planWorkspace(plan, folder, {
        name: at.context,
        folder: `${MODULES_FOLDER}/${at.context}`,
        uses: ['shared'],
    });
    if (isBlank) {
        plan.create(`${base}/view/${names.viewName}.view.ts`, templates.blankView(names));
        plan.create(
            `${base}/view/interfaces/${page}-view.interface.ts`,
            templates.blankViewShape(names),
        );
        plan.create(`${base}/presenter/${page}.presenter.ts`, templates.blankPresenter(names));
    } else {
        await planTable(plan, folder, names);
    }
    plan.delete(`${folder}/${MODULES_FOLDER}/${KEEP_FILE}`);
    for (const [path, content] of Object.entries(sharedFiles)) {
        const shared = `${folder}/src/shared/${path}`;
        if (!plan.exists(shared)) plan.create(shared, content);
    }

    await planRoute(plan, base, names);
    await planPermissions(plan, base, names, { isBlank });

    const manifest = manifestOf(folder, at);
    if (!modules.includes(at)) {
        plan.create(manifest, templates.manifest({ module, name: camel(module) }));
        await plan.update(`${folder}/${REGISTRY_PATH}`, (code) =>
            addToConst(
                addImport(
                    code,
                    `import ${camel(module)} from './modules/${at.context}/${module}/${module}.module.ts';`,
                ),
                'modules',
                camel(module),
            ),
        );
    }
    await plan.update(manifest, (code) => wirePage(code, names, { isBlank }));
    if (!isBlank) await planServices(plan, base, names);
    const words = `${base}/${module}.text.ts`;
    if (!plan.exists(words)) plan.create(words, templates.text(module));
    await plan.update(words, (code) =>
        addWords(code, {
            ...(isBlank ? {} : PAGE_WORDS),
            [title]: options.titleTh ?? title,
        }),
    );
    await plan.formatted();
    const written = [...plan.files].flatMap(([path, file]) =>
        file.action === 'create' ? [{ path, content: file.content }] : [],
    );
    plan.differing.push(...(await differingShared(plan, `${folder}/src/shared`, written)));
    return plan;
}

/** Adds the page to the module's routes: the one place its name is written. */
async function planRoute(plan: Plan, base: string, names: IPageNames): Promise<void> {
    const { page, routes, routeKey, route } = names;
    const path = `${base}/domain/constants/routes.constants.ts`;
    if (!plan.exists(path)) plan.create(path, templates.routes(names));
    await plan.update(path, (code) => {
        if (keysOfConst(code, routes).includes(routeKey)) {
            throw new CliError(`The module "${names.module}" already has the route "${page}"`);
        }
        return addToConst(code, routes, `${routeKey}: ${quote(route)}`);
    });
}

/**
 * Names the right to open the page, and for a page with a table the rights to write it, unless the
 * module already has one under that key.
 */
async function planPermissions(
    plan: Plan,
    base: string,
    names: IPageNames,
    { isBlank }: { isBlank: boolean },
): Promise<void> {
    const { permissions, record, routeKey, permission, createKey, updateKey, deleteKey } = names;
    const path = `${base}/domain/constants/permissions.constants.ts`;
    if (!plan.exists(path)) plan.create(path, templates.permissions(names));
    const resource = snake(record);
    const wanted: [string, string][] = [
        [routeKey, permission],
        ...(isBlank
            ? []
            : ([
                  [createKey, `${resource}:create`],
                  [updateKey, `${resource}:update`],
                  [deleteKey, `${resource}:delete`],
              ] satisfies [string, string][])),
    ];
    await plan.update(path, (code) =>
        wanted
            .filter(([key]) => !keysOfConst(code, permissions).includes(key))
            .reduce(
                (result, [key, value]) =>
                    addToConst(result, permissions, `${key}: ${quote(value)}`),
                code,
            ),
    );
}

/** The files of a page with a table of its own. */
async function planTable(plan: Plan, folder: string, names: IPageNames): Promise<void> {
    const { page, viewName, record } = names;
    const base = baseOf(folder, names);
    const declarations = {
        [`domain/models/${record}.model.ts`]: templates.model(names),
        [`domain/interfaces/${record}-draft.interface.ts`]: templates.draftShape(names),
        [`domain/interfaces/${record}-form.interface.ts`]: templates.formShape(names),
        [`infrastructure/dto/${record}-write.dto.ts`]: templates.writeDTO(names),
        [`infrastructure/constants/${page}-path.constants.ts`]: templates.path(names),
        [`view/constants/${record}-form.constants.ts`]: templates.form(names),
        [`view/interfaces/${page}-view.interface.ts`]: templates.viewShape(names),
        [`view/interfaces/${page}-view-options.interface.ts`]: templates.viewOptionsShape(names),
    };
    for (const [path, content] of Object.entries(declarations))
        plan.create(`${base}/${path}`, content);
    plan.create(
        `${base}/infrastructure/constants/${page}-searched-columns.constants.ts`,
        templates.searchedColumns(names),
    );
    plan.create(`${base}/infrastructure/${record}.mapper.ts`, templates.mapper(names));
    plan.create(
        `${base}/infrastructure/repositories/${record}.repository.ts`,
        templates.repository(names),
    );
    plan.create(`${base}/domain/usecases/${record}-form.usecase.ts`, templates.formRules(names));
    plan.create(`${base}/view/${viewName}.view.ts`, templates.view(names));
    plan.create(`${base}/view/components/${record}-dialog.component.ts`, templates.dialog(names));
    plan.create(`${base}/presenter/${page}.presenter.ts`, templates.presenter(names));
    // An application on a real backend has no mock/ to keep a table in.
    const hasMock = plan.exists(`${folder}/mock/index.ts`);
    const context = `${folder}/${MODULES_FOLDER}/${names.context}`;
    if (hasMock) {
        plan.create(`${folder}/data/${page}.json`, templates.seed());
        await planMock(plan, folder, names.context);
        await plan.update(`${context}/mock/index.ts`, (code) => addResource(code, names));
    }
    if (!plan.exists(`${context}/tests/tsconfig.json`)) {
        plan.create(`${context}/tests/tsconfig.json`, testsConfig);
        await plan.update(`${context}/package.json`, withTests);
    }
    plan.create(`${context}/tests/${page}.test.ts`, templates.test(names, { hasMock }));
}

/** The tables of a context, which the application adds to its own list. */
async function planMock(plan: Plan, folder: string, context: string): Promise<void> {
    const path = `${MODULES_FOLDER}/${context}/mock/index.ts`;
    if (plan.exists(`${folder}/${path}`)) return;
    plan.create(`${folder}/${path}`, templates.contextMock);
    const name = camel(context);
    await plan.update(`${folder}/mock/index.ts`, (code) =>
        addToConst(
            addImport(code, `import { mockResources as ${name} } from '../${path}';`),
            'mockResources',
            `...${name}`,
        ),
    );
}

/** The services of a module, as `ctx.services` knows them. */
async function planServices(plan: Plan, base: string, names: IPageNames): Promise<void> {
    const { module, record, Record, serviceKey } = names;
    const path = `${base}/interfaces/${module}-services.interface.ts`;
    if (!plan.exists(path)) {
        plan.create(path, templates.servicesShape(names));
        return;
    }
    const Repository = `${Record}Repository`;
    await plan.update(path, (code) =>
        addMember(
            addImport(
                code,
                `import type { ${Repository} } from '../infrastructure/repositories/${record}.repository.ts';`,
            ),
            `I${pascal(module)}Services`,
            `${serviceKey}: ${Repository}`,
        ),
    );
}

function addResource(code: string, names: IPageNames): string {
    const { module, permissions } = names;
    const seeded = code.includes('seedFrom')
        ? code
        : addImport(code, "import { seedFrom } from '@dekui/desktop-shell/mock';");
    const from = `../${module}/domain/constants/permissions.constants.ts`;
    const named = seeded.includes(from)
        ? seeded
        : addImport(seeded, `import { ${permissions} } from '${from}';`);
    return addToConst(named, 'mockResources', templates.resource(names));
}

/** Adds what the module's words do not have yet, its own and those it spreads in. */
function addWords(code: string, words: Record<string, string>): string {
    const spread = code.includes('...COMMON_THAI') ? COMMON_WORDS : [];
    const known = [...keysOfConst(code, 'THAI'), ...spread];
    return Object.entries(words)
        .filter(([english]) => !known.includes(english))
        .reduce(
            (result, [english, thai]) =>
                addToConst(result, 'THAI', `${quote(english)}: ${quote(thai)}`),
            code,
        );
}

function wirePage(code: string, names: IPageNames, { isBlank }: { isBlank: boolean }): string {
    const { module, page, record, Page, Record, serviceKey, routes, routeKey, title } = names;
    const { permissions } = names;
    const route = `${routes}.${routeKey}`;
    const permission = `${permissions}.${routeKey}`;
    const Repository = `${Record}Repository`;
    const open = `run: () => app.workspace.open(${route})`;
    const words = `import { t } from './${module}.text.ts';`;
    const table = `import { ${routes} } from './domain/constants/routes.constants.ts';`;
    const rights = `import { ${permissions} } from './domain/constants/permissions.constants.ts';`;
    const steps: ((code: string) => string)[] = [
        (source): string =>
            source.includes(`./${module}.text.ts`) ? source : addImport(source, words),
        (source): string =>
            source.includes('./domain/constants/routes.constants.ts')
                ? source
                : addImport(source, table),
        (source): string =>
            source.includes('./domain/constants/permissions.constants.ts')
                ? source
                : addImport(source, rights),
        (source): string =>
            isBlank
                ? source
                : addImport(
                      source,
                      `import { ${Repository} } from './infrastructure/repositories/${record}.repository.ts';`,
                  ),
        (source): string =>
            isBlank
                ? source
                : addService(source, {
                      key: serviceKey,
                      Service: Repository,
                      name: `I${pascal(module)}Services`,
                      from: `./interfaces/${module}-services.interface.ts`,
                  }),
        (source): string =>
            addToProperty(
                source,
                'routes',
                // The page is fetched when it is first opened, not when the application starts.
                `{ name: ${route}, path: '${page}', title: t(${title}), permission: ${permission}, create: async (ctx) => (await import('./presenter/${page}.presenter.ts')).create${Page}Presenter(ctx) }`,
                (item) => `routes: [${item}]`,
            ),
        (source): string =>
            addToProperty(
                source,
                'commands',
                `{ id: ${route}, title: t(${title}), permission: ${permission}, ${open} }`,
                (item) => `commands: (app) => [${item}]`,
            ),
        (source): string =>
            addToProperty(
                source,
                'launcher',
                `{ icon: 'template', mark: '${Page.slice(0, 2)}', title: t(${title}), detail: '', command: ${route} }`,
                (item) => `launcher: [${item}]`,
            ),
    ];
    return steps.reduce((result, step) => step(result), code);
}

/** A part of a module's screen. */
export async function planComponent(
    root: string,
    module: string,
    name: string,
    app?: string,
): Promise<Plan> {
    assertKebab(module, 'The module name');
    assertKebab(name, 'The component name');
    const folder = await appFolder(root, app);
    const plan = new Plan(root);
    const at = (await modulesIn(root, folder)).find((known) => known.module === module);
    if (at === undefined) {
        throw new CliError(
            `There is no module "${module}". Create it with: pnpm gen page <context>-bc/${module}`,
        );
    }
    const base = baseOf(folder, at);
    plan.create(
        `${base}/view/components/${name}.component.ts`,
        templates.component(pascal(name), name),
    );
    plan.create(
        `${base}/view/interfaces/${name}.interface.ts`,
        templates.componentShape(pascal(name)),
    );
    return plan.formatted();
}
