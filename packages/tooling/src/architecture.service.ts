/**
 * Which file of an application may import which. A module has four layers (MVP, passive view):
 *
 *     presenter -> api (storage) -> domain (rules) -> view (screen)
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import ts from 'typescript';

import { declarationProblems } from './declarations.util.ts';
import type { IImported } from './interfaces/imported.interface.ts';
import type { IPlace } from './interfaces/place.interface.ts';
import type { IRule } from './interfaces/rule.interface.ts';
import {
    isDeclarationFolder,
    isLayer,
    placementProblem,
    sharedPlacementProblem,
    TEXT_FILE,
} from './placement.util.ts';
import type { Layer } from './types/layer.type.ts';

const SHELL = '@dekui/desktop-shell';

const PURE = [
    'DAY_MINUTES',
    'HOUR_MINUTES',
    'LOCALE_TAGS',
    'WEEK_DAYS',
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
    'joinFacts',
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
const CONTEXT = ['IApp', 'IPageContext', 'Services'];

const RULES: Record<Layer, IRule> = {
    api: {
        own: ['api', 'domain'],
        takesDomainValues: true,
        isAllowed: (name) => PURE.includes(name),
        hidden: ['IPageContext'],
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
function importsOf(file: string): IImported[] {
    const source = ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.ESNext,
        true,
    );
    const found: IImported[] = [];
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

const SHARED = 'shared';

function placeOf(source: string, file: string): IPlace {
    const [top = '', ...rest] = relative(source, file).split(sep);
    if (top === SHARED) return { unit: SHARED, folder: rest[0] };
    if (top !== 'modules') return { unit: '', folder: undefined };
    const [context = '', module = '', folder] = rest;
    return { unit: `${context}/${module}`, folder };
}

/** Why a file may not import a relative path, or null. */
function relativeProblem(
    own: IPlace,
    other: IPlace,
    layer: Layer,
    values: string[],
): string | null {
    if (own.unit === SHARED && other.unit !== SHARED) return 'shared/ knows no module';
    const { folder: target } = other;
    if (target !== undefined && TEXT_FILE.test(target)) return null;
    const isOwn = other.unit === own.unit || other.unit === SHARED;
    // What stands beside the layers, for all of them. A constant there may be read by a view too.
    if (target !== undefined && isDeclarationFolder(target)) {
        if (!isOwn) return 'another module is used through its domain/ only';
        return values.length > 0 && target !== 'constants'
            ? 'only types come from interfaces/ and types/'
            : null;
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
