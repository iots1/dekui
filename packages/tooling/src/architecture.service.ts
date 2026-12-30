/**
 * Which file of an application may import which. A module has four layers (MVP, passive view):
 *
 *     presenter -> api (storage) -> domain (rules) -> view (screen)
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import ts from 'typescript';

import { pascal } from './generate/names.util.ts';
import {
    isLayer,
    isShapeFolder,
    placementProblem,
    sharedPlacementProblem,
    TEXT_FILE,
    type Layer,
} from './placement.util.ts';

const SHELL = '@dekui/desktop-shell';

interface Imported {
    from: string;
    /** Values taken at run time; empty for `import type`. */
    values: string[];
    names: string[];
}

interface Rule {
    /** Layers of the own module that may be imported. */
    own: Layer[];
    /** True when a value, not only a type, may come from domain/. */
    takesDomainValues: boolean;
    /** May this name be taken from the desktop as a value? */
    isAllowed: (name: string) => boolean;
    /** Names that may not be imported, even as types. */
    hidden: string[];
}

const PURE = [
    'addDays',
    'addMinutes',
    'addMonths',
    'atOf',
    'createTranslator',
    'dayOf',
    'daysBetween',
    'daysOf',
    'formatDate',
    'formatDateLong',
    'formatWeekday',
    'locale',
    'localized',
    'minutesBetween',
    'monthStart',
    'parseDate',
    'parseTime',
    'timeOf',
    'todayIso',
    'weekStart',
    'weekdayIndex',
];
/** What fetches or stands in for the server. The entry point hands a client to the modules. */
const WIRING = ['ApiClient', 'createMockFetch', 'seedFrom', 'startDesktop'];
const CONTEXT = ['App', 'PageContext', 'Services'];

const RULES: Record<Layer, Rule> = {
    api: {
        own: ['api', 'domain'],
        takesDomainValues: true,
        isAllowed: (name) => PURE.includes(name),
        hidden: ['PageContext'],
    },
    domain: {
        own: ['domain'],
        takesDomainValues: true,
        isAllowed: (name) => PURE.includes(name),
        hidden: CONTEXT,
    },
    view: {
        own: ['view'],
        takesDomainValues: false,
        isAllowed: (name) => !WIRING.includes(name),
        hidden: CONTEXT,
    },
    presenter: {
        own: ['api', 'domain', 'view', 'presenter'],
        takesDomainValues: true,
        isAllowed: (name) => name !== 'h' && !WIRING.includes(name),
        hidden: [],
    },
};

function filesIn(folder: string): string[] {
    return readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile() && e.name.endsWith('.ts'))
        .map((e) => join(e.parentPath, e.name));
}

/** `import`, `export … from` and `import()` of one file. */
function importsOf(file: string): Imported[] {
    const source = ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.ESNext,
        true,
    );
    const found: Imported[] = [];
    const visit = (node: ts.Node): void => {
        const isDeclaration = ts.isImportDeclaration(node) || ts.isExportDeclaration(node);
        if (
            isDeclaration &&
            node.moduleSpecifier !== undefined &&
            ts.isStringLiteral(node.moduleSpecifier)
        ) {
            const clause = ts.isImportDeclaration(node) ? node.importClause : undefined;
            const bindings = ts.isImportDeclaration(node)
                ? clause?.namedBindings
                : node.exportClause;
            const elements =
                bindings !== undefined &&
                (ts.isNamedImports(bindings) || ts.isNamedExports(bindings))
                    ? [...bindings.elements]
                    : [];
            const isTypeOnly = ts.isImportDeclaration(node)
                ? clause?.phaseModifier === ts.SyntaxKind.TypeKeyword
                : node.isTypeOnly;
            const names = elements.map((e) => (e.propertyName ?? e.name).text);
            if (clause?.name !== undefined) names.push(clause.name.text);
            const values = isTypeOnly
                ? []
                : [
                      ...elements
                          .filter((e) => !e.isTypeOnly)
                          .map((e) => (e.propertyName ?? e.name).text),
                      ...(clause?.name === undefined ? [] : [clause.name.text]),
                  ];
            found.push({ from: node.moduleSpecifier.text, values, names });
        } else if (
            ts.isCallExpression(node) &&
            node.expression.kind === ts.SyntaxKind.ImportKeyword
        ) {
            const [argument] = node.arguments;
            if (argument !== undefined && ts.isStringLiteral(argument)) {
                found.push({ from: argument.text, values: ['*'], names: [] });
            }
        }
        ts.forEachChild(node, visit);
    };
    visit(source);
    return found;
}

/** Where a file below src/ stands: in a module or in shared/, and in which folder of it. */
interface Place {
    /** 'shared', or '<context>-bc/<module>'; empty elsewhere. */
    unit: string;
    /** The layer, or the file itself when it stands beside the layers. */
    folder: string | undefined;
}

const SHARED = 'shared';

function placeOf(source: string, file: string): Place {
    const [top = '', ...rest] = relative(source, file).split(sep);
    if (top === SHARED) return { unit: SHARED, folder: rest[0] };
    if (top !== 'modules') return { unit: '', folder: undefined };
    const [context = '', module = '', folder] = rest;
    return { unit: `${context}/${module}`, folder };
}

/** Why a file may not import a relative path, or null. */
function relativeProblem(own: Place, other: Place, layer: Layer, values: string[]): string | null {
    if (own.unit === SHARED && other.unit !== SHARED) return 'shared/ knows no module';
    const { folder: target } = other;
    if (target !== undefined && TEXT_FILE.test(target)) return null;
    const isOwn = other.unit === own.unit || other.unit === SHARED;
    // The shapes that the files beside the layers use.
    if (target !== undefined && isShapeFolder(target)) {
        if (!isOwn) return 'another module is used through its domain/ only';
        return values.length > 0 ? 'only types come from interfaces/ and types/' : null;
    }
    if (!isLayer(target)) return 'a layer imports only from the layers of a module or of shared/';
    const rule = RULES[layer];
    if (target === 'domain') {
        return !rule.takesDomainValues && values.length > 0
            ? 'a view takes only types from domain/ (import type)'
            : null;
    }
    if (!isOwn) return 'another module is used through its domain/ only';
    return rule.own.includes(target) ? null : `${layer}/ may not import from ${target}/`;
}

/** An interface or a type alias stands in a file of its own, named for it. */
function declarationProblems(file: string): string[] {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.ESNext);
    // What stands inside `declare module` extends another package's type, and stays there.
    const declared = source.statements.filter(
        (node) => ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node),
    );
    const [, stem = '', kind] = /^(.+)\.(interface|type)\.ts$/.exec(basename(file)) ?? [];
    if (kind === undefined) {
        return declared.map((node) => {
            const folder = ts.isInterfaceDeclaration(node) ? 'interfaces' : 'types';
            return `declares ${node.name.text}: it goes in a file of its own in ${folder}/`;
        });
    }
    const expected = `${kind === 'interface' ? 'I' : ''}${pascal(stem)}`;
    const [only, ...more] = declared;
    const isExpected =
        only !== undefined &&
        more.length === 0 &&
        only.name.text === expected &&
        ts.isInterfaceDeclaration(only) === (kind === 'interface');
    return isExpected ? [] : [`holds one ${kind}, named ${expected}`];
}

/** Each entry says which file imports what it may not, or stands where it does not belong. */
export function layerViolations(appRoot: string): string[] {
    const source = join(resolve(appRoot), 'src');
    const roots = [
        { root: join(source, 'modules'), problemWith: placementProblem },
        { root: join(source, SHARED), problemWith: sharedPlacementProblem },
    ];
    const problems: string[] = [];
    for (const { root, problemWith } of roots) {
        for (const file of existsSync(root) ? filesIn(root) : []) {
            const misplaced = problemWith(relative(root, file).split(sep).join('/'));
            if (misplaced !== null) problems.push(`${relative(appRoot, file)}: ${misplaced}`);
            for (const why of declarationProblems(file)) {
                problems.push(`${relative(appRoot, file)} ${why}`);
            }
            const own = placeOf(source, file);
            const layer = own.folder;
            if (!isLayer(layer)) continue;
            const rule = RULES[layer];
            for (const { from, values, names } of importsOf(file)) {
                const say = (why: string): void => {
                    problems.push(`${relative(appRoot, file)} imports '${from}': ${why}`);
                };
                if (names.some((name) => rule.hidden.includes(name))) {
                    say(`${layer}/ does not see the application`);
                }
                if (from === SHELL) {
                    const refused = values.filter((name) => !rule.isAllowed(name));
                    if (refused.length > 0) say(`${layer}/ may not use ${refused.join(', ')}`);
                    continue;
                }
                if (!from.startsWith('.')) {
                    say(`only ${SHELL} is used by a layer`);
                    continue;
                }
                const target = placeOf(source, resolve(dirname(file), from));
                const why = relativeProblem(own, target, layer, values);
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
