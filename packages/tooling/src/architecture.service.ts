/**
 * Which file of an application may import which. A module has four layers (MVP, passive view):
 *
 *     presenter -> infrastructure (server, storage) -> domain (records, rules) -> view (screen)
 */
import { existsSync, readdirSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';

import {
    CONTEXT_TYPES,
    ENTRY_FILE,
    PURE_SHELL_NAMES,
    SESSION_UNIT,
    SHELL_PACKAGE,
    WIRING_SHELL_NAMES,
} from './constants/architecture.constants.ts';
import { WHOLE_MODULE } from './constants/imports.constants.ts';
import {
    OPERATIONS_FOLDER,
    SHARED_FOLDER,
    TEST_FILE,
    TESTS_FOLDER,
    TEXT_FILE,
} from './constants/placement.constants.ts';
import { contextCycles } from './context-cycles.util.ts';
import { declarationProblems } from './declarations.util.ts';
import { filesIn, importsOf, unfollowedImportsOf } from './imports.util.ts';
import type { IPlace } from './interfaces/place.interface.ts';
import type { IRule } from './interfaces/rule.interface.ts';
import {
    isDeclarationFolder,
    isLayer,
    operationsPlacementProblem,
    placementProblem,
    sharedPlacementProblem,
} from './placement.util.ts';
import { servicesBuiltIn } from './service-builds.util.ts';
import { sharedContentProblems } from './shared-content.util.ts';
import type { Layer } from './types/layer.type.ts';
import { unnamedLinks } from './workspace-links.util.ts';

const rules: Record<Layer, IRule> = {
    infrastructure: {
        own: ['infrastructure', 'domain'],
        takesDomainValues: true,
        isAllowed: (name) => PURE_SHELL_NAMES.includes(name),
        hidden: ['IPageContext'],
    },
    domain: {
        own: ['domain'],
        takesDomainValues: true,
        isAllowed: (name) => PURE_SHELL_NAMES.includes(name),
        hidden: CONTEXT_TYPES,
    },
    view: {
        own: ['view'],
        takesDomainValues: false,
        isAllowed: (name) => !WIRING_SHELL_NAMES.includes(name),
        hidden: CONTEXT_TYPES,
    },
    presenter: {
        own: ['infrastructure', 'domain', 'view', 'presenter'],
        takesDomainValues: true,
        isAllowed: (name) => name !== 'h' && !WIRING_SHELL_NAMES.includes(name),
        hidden: [],
    },
};

function placeOf(source: string, file: string): IPlace {
    const [top = '', ...rest] = relative(source, file).split(sep);
    if (top === SHARED_FOLDER) return { unit: SHARED_FOLDER, folder: rest[0] };
    if (top === OPERATIONS_FOLDER) {
        const [name = '', folder] = rest;
        return { unit: `${OPERATIONS_FOLDER}/${name}`, folder };
    }
    if (top !== 'modules') return { unit: '', folder: undefined };
    const [context = '', module = '', folder] = rest;
    return { unit: `${context}/${module}`, folder };
}

const isFacade = ({ unit }: IPlace): boolean => unit.startsWith(`${OPERATIONS_FOLDER}/`);

/**
 * What a facade may take from a module besides its domain/: the types of the services it is given,
 * and what the module says it needs.
 */
function facadeProblem(target: string | undefined, layer: Layer, values: string[]): string | null {
    if (layer !== 'infrastructure' || (target !== 'infrastructure' && target !== 'interfaces')) {
        return 'another module is used through its domain/ only';
    }
    return values.length > 0
        ? 'a facade takes only types from infrastructure/ and interfaces/: its manifest is given the services'
        : null;
}

/** Why a file may not import a relative path, or null. */
function relativeProblem(
    own: IPlace,
    other: IPlace,
    layer: Layer,
    values: string[],
): string | null {
    if (own.unit === SHARED_FOLDER && other.unit !== SHARED_FOLDER)
        return 'shared/ knows no module';
    if (isFacade(other) && !isFacade(own)) return 'no context knows operations/';
    const { folder: target } = other;
    if (target !== undefined && TEXT_FILE.test(target)) return null;
    const isOwn = other.unit === own.unit || other.unit === SHARED_FOLDER;
    if (!isOwn && isFacade(own) && target !== 'domain') {
        return facadeProblem(target, layer, values);
    }
    // What stands beside the layers, for all of them. A constant there may be read by a view too.
    if (target !== undefined && isDeclarationFolder(target)) {
        if (!isOwn) return 'another module is used through its domain/ only';
        return values.length > 0 && target !== 'constants'
            ? 'only types come from interfaces/ and types/'
            : null;
    }
    if (!isLayer(target)) return 'a layer imports only from the layers of a module or of shared/';
    const rule = rules[layer];
    if (target === 'domain') {
        return !rule.takesDomainValues && values.length > 0
            ? 'a view takes only types from domain/ (import type)'
            : null;
    }
    if (!isOwn) return 'another module is used through its domain/ only';
    return rule.own.includes(target) ? null : `${layer}/ may not import from ${target}/`;
}

/** A sentence in domain/ ties a rule to a language. A table of labels is for the screen. */
function wordsProblem(file: string, layer: Layer, { folder }: IPlace): string | null {
    if (layer !== 'domain' || folder === undefined || !TEXT_FILE.test(folder)) return null;
    return basename(dirname(file)) === 'constants'
        ? null
        : 'domain/ returns no words: return a code or data, and let the presenter pick the words ' +
              'with t(). Only a label table in domain/constants/ reads them';
}

const isManifest = ({ unit, folder }: IPlace): boolean =>
    unit !== '' && unit !== SHARED_FOLDER && folder?.endsWith('.module.ts') === true;

/** A manifest is not a layer. It builds the services of its own module, and is given every other. */
function manifestProblems(source: string, file: string, own: IPlace): string[] {
    return importsOf(file)
        .filter(({ from, values }) => {
            if (!from.startsWith('.') || values.length === 0) return false;
            const target = placeOf(source, resolve(dirname(file), from));
            return target.folder === 'infrastructure' && target.unit !== own.unit;
        })
        .map(
            ({ from }) =>
                `imports '${from}': a manifest does not build the service of another module, ` +
                'which would be a second one. Take the built one from deps.services, and ' +
                'import its type only (import type)',
        );
}

/** A second `new` of one class in the manifest that builds it. */
function rebuildProblems(file: string): string[] {
    const built = new Set<string>();
    return servicesBuiltIn(file).flatMap(({ name, from }) => {
        const service = `${name} ${from === null ? '' : resolve(dirname(file), from)}`;
        const isSecond = built.has(service);
        built.add(service);
        return isSecond
            ? [
                  `builds ${name} again: a service is built once. Keep the first one in a ` +
                      'const, and give that to what needs it',
              ]
            : [];
    });
}

/** A service built by what is no manifest, the session's in the entry point aside. */
function buildProblems(source: string, file: string): string[] {
    const isEntry = file === join(source, ENTRY_FILE);
    return servicesBuiltIn(file)
        .filter(({ from }) => {
            if (!isEntry || from === null) return true;
            const { unit, folder } = placeOf(source, resolve(dirname(file), from));
            return unit !== SESSION_UNIT || folder !== 'infrastructure';
        })
        .map(
            ({ name }) =>
                `builds ${name}: a service is built once, in the manifest of its module. ` +
                'Take the built one from ctx.services, or be given it',
        );
}

/** A test, and what helps it, builds what it needs. */
const isAmongTests = (path: string): boolean => path.split(sep).includes(TESTS_FOLDER);

/**
 * A computed `import()` slips past every rule that reads what a file imports: the layers, the
 * manifests and the circles of contexts.
 */
function unfollowedProblems(file: string): string[] {
    return unfollowedImportsOf(file).map(
        (path) =>
            `imports ${path}: a path the check cannot follow. Write the path out, one import() ` +
            'for each file it may be',
    );
}

/**
 * What any source of an application may do wrong, its tests aside: a path the check cannot follow,
 * and a second instance of a service.
 */
function sourceProblems(appRoot: string, source: string): string[] {
    return (existsSync(source) ? filesIn(source) : [])
        .filter((file) => !TEST_FILE.test(file) && !isAmongTests(relative(source, file)))
        .flatMap((file) => {
            const own = placeOf(source, file);
            const found = isManifest(own)
                ? [...manifestProblems(source, file, own), ...rebuildProblems(file)]
                : buildProblems(source, file);
            return [...unfollowedProblems(file), ...found].map(
                (why) => `${relative(appRoot, file)} ${why}`,
            );
        });
}

/** The modules of an application, by the manifest in each. */
function modulesIn(modules: string): string[] {
    if (!existsSync(modules)) return [];
    return filesIn(modules)
        .filter((file) => file.endsWith('.module.ts'))
        .map((file) => basename(dirname(file)));
}

/** Code of a context in shared/, which every context would then be tested again for. */
function sharedProblems(source: string): string[] {
    const shared = join(source, SHARED_FOLDER);
    const modules = modulesIn(join(source, 'modules'));
    return (existsSync(shared) ? filesIn(shared) : [])
        .filter((file) => !TEST_FILE.test(file))
        .flatMap((file) =>
            sharedContentProblems(file, modules).map(
                (why) => `${relative(dirname(source), file)} ${why}`,
            ),
        );
}

/** Each entry says which file imports what it may not, or stands where it does not belong. */
export function layerViolations(appRoot: string): string[] {
    const source = join(resolve(appRoot), 'src');
    const roots = [
        { root: join(source, 'modules'), problemWith: placementProblem },
        { root: join(source, SHARED_FOLDER), problemWith: sharedPlacementProblem },
        { root: join(source, OPERATIONS_FOLDER), problemWith: operationsPlacementProblem },
    ];
    const problems: string[] = [
        ...contextCycles(appRoot),
        ...unnamedLinks(appRoot),
        ...sharedProblems(source),
        ...sourceProblems(appRoot, source),
    ];
    for (const { root, problemWith } of roots) {
        for (const file of existsSync(root) ? filesIn(root) : []) {
            const misplaced = problemWith(relative(root, file).split(sep).join('/'));
            if (misplaced !== null) problems.push(`${relative(appRoot, file)}: ${misplaced}`);
            if (TEST_FILE.test(file)) continue;
            for (const why of declarationProblems(file)) {
                problems.push(`${relative(appRoot, file)} ${why}`);
            }
            const own = placeOf(source, file);
            const layer = own.folder;
            if (!isLayer(layer)) continue;
            const rule = rules[layer];
            for (const { from, values, names } of importsOf(file)) {
                const say = (why: string): void => {
                    problems.push(`${relative(appRoot, file)} imports '${from}': ${why}`);
                };
                if (names.some((name) => rule.hidden.includes(name))) {
                    say(`${layer}/ does not see the application`);
                }
                if (from === SHELL_PACKAGE) {
                    // All of the kit holds what the layer may not use, or see.
                    const reaches = rule.hidden.length > 0 ? names : values;
                    if (reaches.includes(WHOLE_MODULE)) {
                        say(`${layer}/ may not take all of ${SHELL_PACKAGE}: name what it uses`);
                        continue;
                    }
                    const refused = values.filter((name) => !rule.isAllowed(name));
                    if (refused.length > 0) say(`${layer}/ may not use ${refused.join(', ')}`);
                    continue;
                }
                if (!from.startsWith('.')) {
                    say(`only ${SHELL_PACKAGE} is used by a layer`);
                    continue;
                }
                const target = placeOf(source, resolve(dirname(file), from));
                const why =
                    relativeProblem(own, target, layer, values) ??
                    wordsProblem(file, layer, target);
                if (why !== null) say(why);
            }
        }
    }
    return problems;
}

/** A package never knows of an application. */
export function packageViolations(workspaceRoot: string): string[] {
    const packages = join(resolve(workspaceRoot), 'packages');
    const apps = join(resolve(workspaceRoot), 'apps');
    return readdirSync(packages).flatMap((name) => {
        const src = join(packages, name, 'src');
        return filesIn(src).flatMap((file) =>
            importsOf(file)
                .filter(
                    ({ from }) =>
                        from.startsWith('.') &&
                        resolve(dirname(file), from).startsWith(`${apps}${sep}`),
                )
                .map(({ from }) => `${relative(workspaceRoot, file)} imports '${from}'`),
        );
    });
}
