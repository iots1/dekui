/** Works out what a command writes; writing it is a separate step, so --dry-run is the same run. */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

import { isContext } from '../placement.util.ts';
import * as appTemplates from './app-templates.util.ts';
import {
    addImport,
    addMember,
    addService,
    addToConst,
    addToProperty,
    describeManifest,
    keysOfConst,
} from './manifest.util.ts';
import { assertKebab, camel, CliError, pascal, sentence, singular } from './names.util.ts';
import * as templates from './page-templates.util.ts';
import { COMMON_WORDS, SHARED_FILES } from './shared-templates.util.ts';

/** The workspace these templates belong to; its Prettier settings format what is generated. */
const CONFIG = fileURLToPath(new URL('../../../../.prettierrc.cjs', import.meta.url));
const APPS = 'apps';
const REGISTRY = 'src/registry.config.ts';
const KEEP = '.gitkeep';

/** A single-quoted JS string, so a title may hold a quote. */
const quote = (text: string): string => `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;

type PlannedFile = { action: 'create' | 'update'; content: string } | { action: 'delete' };

export class Plan {
    readonly #root: string;
    /** By path, from the root of the workspace. */
    readonly files: Map<string, PlannedFile> = new Map<string, PlannedFile>();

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

    /** Formatted like the rest of the project, so generated code passes the check as it is. */
    async formatted(): Promise<this> {
        const options = await resolveConfig(CONFIG, { config: CONFIG });
        for (const [path, file] of this.files) {
            if (file.action === 'delete' || !/\.(ts|json|html|scss)$/.test(path)) continue;
            file.content = await format(file.content, { ...options, filepath: path });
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
    const entries = await readdir(join(root, APPS), { withFileTypes: true }).catch(() => []);
    return entries
        .filter((e) => e.isDirectory() && existsSync(join(root, APPS, e.name, REGISTRY)))
        .map((e) => e.name);
}

/** The app that was named, or the only one there is. */
async function appFolder(root: string, app: string | undefined): Promise<string> {
    const apps = await appsIn(root);
    const [only, ...more] = apps;
    if (app === undefined && only !== undefined && more.length === 0) return `${APPS}/${only}`;
    if (app !== undefined && apps.includes(app)) return `${APPS}/${app}`;
    const known = apps.length === 0 ? 'there is none' : apps.join(', ');
    throw new CliError(
        app === undefined
            ? `Say which app with --app (${known}). Create one with: pnpm gen app <name>`
            : `There is no app "${app}" (${known}). Create it with: pnpm gen app ${app}`,
    );
}

export async function planApp(root: string, app: string, title?: string): Promise<Plan> {
    assertKebab(app, 'The app name');
    if (existsSync(join(root, APPS, app))) throw new CliError(`The app "${app}" already exists`);
    const plan = new Plan(root);
    const files = appTemplates.appFiles({ app, title: title ?? sentence(app) });
    for (const [path, content] of Object.entries(files)) {
        plan.create(`${APPS}/${app}/${path}`, content);
    }
    return plan.formatted();
}

interface PageOptions {
    app?: string | undefined;
    title?: string | undefined;
    record?: string | undefined;
    /** The title in Thai; the English one stands in until it is given. */
    titleTh?: string | undefined;
    /** Only a view and a presenter: the page shows data the application already has. */
    blank?: boolean | undefined;
    /** The bounded context of a module that is not there yet. */
    context?: string | undefined;
}

/** A module and the folder of its bounded context. */
interface ModuleAt {
    context: string;
    module: string;
}

async function foldersIn(path: string): Promise<string[]> {
    const entries = await readdir(path, { withFileTypes: true }).catch(() => []);
    return entries.filter((e) => e.isDirectory()).map((e) => e.name);
}

async function modulesIn(root: string, folder: string): Promise<ModuleAt[]> {
    const modules = join(root, folder, 'src/modules');
    const found = await Promise.all(
        (await foldersIn(modules)).map(async (context) =>
            (await foldersIn(join(modules, context))).map((module) => ({ context, module })),
        ),
    );
    return found.flat();
}

const baseOf = (folder: string, { context, module }: ModuleAt): string =>
    `${folder}/src/modules/${context}/${module}`;

const manifestOf = (folder: string, at: ModuleAt): string =>
    `${baseOf(folder, at)}/${at.module}.module.ts`;

/** Where a module is, or where a new one goes: a module name stands in one context only. */
function placeOf(modules: ModuleAt[], module: string, context: string | undefined): ModuleAt {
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
    modules: ModuleAt[],
    folder: string,
    { route, path, key }: { route: string; path: string; key: string | null },
): Promise<void> {
    for (const at of modules) {
        const { module } = at;
        const manifest = describeManifest(await plan.read(manifestOf(folder, at)));
        // Services of every module share one object, so a second one would replace the first.
        if (key !== null && manifest.services.includes(key)) {
            throw new CliError(`The module "${module}" already has a service "${key}"`);
        }
        if (manifest.routes.some((r) => r.name === route || r.path === path)) {
            throw new CliError(`The module "${module}" already has the route "${path}"`);
        }
    }
}

export async function planPage(
    root: string,
    module: string,
    page: string = module,
    options: PageOptions = {},
): Promise<Plan> {
    assertKebab(module, 'The module name');
    assertKebab(page, 'The page name');
    const record = assertKebab(options.record ?? singular(page), 'The record name');
    const folder = await appFolder(root, options.app);
    const title = options.title ?? sentence(page);
    const isBlank = options.blank === true;
    const modules = await modulesIn(root, folder);
    const at = placeOf(modules, module, options.context);
    const plan = new Plan(root);
    const names: templates.PageNames = {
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
    };
    await refuseClashes(plan, modules, folder, {
        route: names.route,
        path: page,
        key: isBlank ? null : names.serviceKey,
    });

    const base = baseOf(folder, at);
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
    plan.delete(`${folder}/src/modules/${KEEP}`);
    for (const [path, content] of Object.entries(SHARED_FILES)) {
        const shared = `${folder}/src/shared/${path}`;
        if (!plan.exists(shared)) plan.create(shared, content);
    }

    const manifest = manifestOf(folder, at);
    if (!modules.includes(at)) {
        plan.create(manifest, templates.manifest({ module, name: camel(module) }));
        await plan.update(`${folder}/${REGISTRY}`, (code) =>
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
            ...(isBlank ? {} : templates.WORDS),
            [title]: options.titleTh ?? title,
        }),
    );
    return plan.formatted();
}

/** The files of a page with a table of its own. */
async function planTable(plan: Plan, folder: string, names: templates.PageNames): Promise<void> {
    const { page, viewName, record } = names;
    const base = baseOf(folder, names);
    const shapes = {
        [`domain/interfaces/${record}.interface.ts`]: templates.recordShape(names),
        [`domain/interfaces/${record}-draft.interface.ts`]: templates.draftShape(names),
        [`view/interfaces/${page}-view.interface.ts`]: templates.viewShape(names),
        [`view/interfaces/${page}-view-options.interface.ts`]: templates.viewOptionsShape(names),
    };
    for (const [path, content] of Object.entries(shapes)) plan.create(`${base}/${path}`, content);
    plan.create(`${base}/api/${record}.service.ts`, templates.service(names));
    plan.create(`${base}/domain/${record}.model.ts`, templates.model(names));
    plan.create(`${base}/view/${viewName}.view.ts`, templates.view(names));
    plan.create(`${base}/view/components/${record}-dialog.component.ts`, templates.dialog(names));
    plan.create(`${base}/presenter/${page}.presenter.ts`, templates.presenter(names));
    // An application on a real backend has no mock/ to keep a table in.
    const mock = `${folder}/mock/index.ts`;
    const hasMock = plan.exists(mock);
    if (hasMock) {
        plan.create(`${folder}/data/${page}.json`, templates.seed());
        await plan.update(mock, (code) => addResource(code, names));
    }
    plan.create(`${folder}/tests/${page}.test.ts`, templates.test(names, { hasMock }));
}

/** The services of a module, as `ctx.services` knows them. */
async function planServices(plan: Plan, base: string, names: templates.PageNames): Promise<void> {
    const { module, record, Record, serviceKey } = names;
    const path = `${base}/interfaces/${module}-services.interface.ts`;
    if (!plan.exists(path)) {
        plan.create(path, templates.servicesShape(names));
        return;
    }
    const Service = `${Record}Service`;
    await plan.update(path, (code) =>
        addMember(
            addImport(code, `import type { ${Service} } from '../api/${record}.service.ts';`),
            `I${pascal(module)}Services`,
            `${serviceKey}: ${Service}`,
        ),
    );
}

function addResource(code: string, names: templates.PageNames): string {
    const seeded = code.includes('seedFrom')
        ? code
        : addImport(code, "import { seedFrom } from '@dekui/desktop-shell';");
    return addToConst(seeded, 'mockResources', templates.resource(names));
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

function wirePage(
    code: string,
    names: templates.PageNames,
    { isBlank }: { isBlank: boolean },
): string {
    const { module, page, record, Page, Record, serviceKey, route, title } = names;
    const Service = `${Record}Service`;
    const open = `run: () => app.workspace.open('${route}')`;
    const words = `import { t } from './${module}.text.ts';`;
    const steps: ((code: string) => string)[] = [
        (c): string => (c.includes(`./${module}.text.ts`) ? c : addImport(c, words)),
        (c): string =>
            isBlank ? c : addImport(c, `import { ${Service} } from './api/${record}.service.ts';`),
        (c): string =>
            addImport(
                c,
                `import { create${Page}Presenter } from './presenter/${page}.presenter.ts';`,
            ),
        (c): string =>
            isBlank
                ? c
                : addService(c, {
                      key: serviceKey,
                      Service,
                      name: `I${pascal(module)}Services`,
                      from: `./interfaces/${module}-services.interface.ts`,
                  }),
        (c): string =>
            addToProperty(
                c,
                'routes',
                `{ name: '${route}', path: '${page}', title: t(${title}), create: create${Page}Presenter }`,
                (item) => `routes: [${item}]`,
            ),
        (c): string =>
            addToProperty(
                c,
                'commands',
                `{ id: '${route}', title: t(${title}), ${open} }`,
                (item) => `commands: (app) => [${item}]`,
            ),
        (c): string =>
            addToProperty(
                c,
                'launcher',
                `{ icon: 'template', mark: '${Page.slice(0, 2)}', title: t(${title}), detail: '', command: '${route}' }`,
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
