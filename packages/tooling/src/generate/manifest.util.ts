/** Reads and extends the object literals the app is wired with, leaving the rest untouched. */
import ts from 'typescript';

import { CliError } from './names.util.ts';

type List = ts.ObjectLiteralExpression | ts.ArrayLiteralExpression;

export interface ManifestSummary {
    id: string | undefined;
    services: (string | undefined)[];
    routes: { name: string | undefined; path: string | undefined }[];
}

const parse = (code: string): ts.SourceFile =>
    ts.createSourceFile('module.ts', code, ts.ScriptTarget.ESNext, true);

/** The value itself, without `satisfies X`, `as X` or brackets around it. */
function unwrap(node: ts.Node): ts.Node {
    const isWrapped =
        ts.isSatisfiesExpression(node) ||
        ts.isAsExpression(node) ||
        ts.isParenthesizedExpression(node);
    return isWrapped ? unwrap(node.expression) : node;
}

const isList = (node: ts.Node): node is List =>
    ts.isObjectLiteralExpression(node) || ts.isArrayLiteralExpression(node);

const itemsOf = (node: List): ts.NodeArray<ts.Node> =>
    ts.isObjectLiteralExpression(node) ? node.properties : node.elements;

const constants = (source: ts.SourceFile): ts.VariableDeclaration[] =>
    source.statements
        .filter(ts.isVariableStatement)
        .flatMap((statement) => [...statement.declarationList.declarations]);

const valueOfConst = (source: ts.SourceFile, name: string): ts.Expression | undefined =>
    constants(source).find((declaration) => declaration.name.getText() === name)?.initializer;

/** `export default {…}`, or the constant that `export default name` points at. */
function defaultExport(code: string): List {
    const source = parse(code);
    const exported = source.statements.find(ts.isExportAssignment)?.expression;
    const value =
        exported !== undefined && ts.isIdentifier(exported)
            ? valueOfConst(source, exported.text)
            : exported;
    const node = value === undefined ? undefined : unwrap(value);
    if (node === undefined || !isList(node)) throw new CliError('no default export to extend');
    return node;
}

function keyOf(property: ts.Node): string | undefined {
    if (!ts.isObjectLiteralElement(property)) return undefined;
    const { name } = property;
    if (name === undefined) return undefined;
    return ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : undefined;
}

function valueOf(list: ts.Node, key: string): ts.Expression | undefined {
    if (!ts.isObjectLiteralExpression(list)) return undefined;
    const property = list.properties.find((p) => keyOf(p) === key);
    return property !== undefined && ts.isPropertyAssignment(property)
        ? property.initializer
        : undefined;
}

/** The object or array a property holds, directly or as the value an arrow function returns. */
function container(object: ts.Node, key: string): List | null {
    const value = valueOf(object, key);
    if (value === undefined) return null;
    const node = unwrap(ts.isArrowFunction(value) ? value.body : value);
    if (!isList(node)) {
        throw new CliError(`"${key}" is not written as a literal, so it cannot be extended`);
    }
    return node;
}

/** Adds source text as the last item of an object or array literal. */
function append(code: string, node: List, item: string): string {
    const last = itemsOf(node).at(-1);
    const at = last === undefined ? node.getStart() + 1 : last.end;
    return `${code.slice(0, at)}${last === undefined ? '' : ','}\n${item}${code.slice(at)}`;
}

/** `wrap(item)` is the whole property, for a manifest that does not have it yet. */
export function addToProperty(
    code: string,
    key: string,
    item: string,
    wrap: (item: string) => string,
): string {
    const object = defaultExport(code);
    const node = container(object, key);
    return node === null ? append(code, object, wrap(item)) : append(code, node, item);
}

/** The name a `services: (deps) => …` function gives what it is handed. */
function parameterOf(value: ts.Expression | undefined): string {
    if (value === undefined || !ts.isArrowFunction(value)) return 'deps';
    return value.parameters[0]?.name.getText() ?? 'deps';
}

/**
 * Adds a service to the manifest. `ctx.services` gets its type from the interface `name`, which
 * stands in `from`; the first service of a module joins the two.
 */
export function addService(
    code: string,
    { key, Service, name, from }: { key: string; Service: string; name: string; from: string },
): string {
    const services = valueOf(defaultExport(code), 'services');
    const wired = addToProperty(
        code,
        'services',
        `${key}: new ${Service}(${parameterOf(services)})`,
        (item) => `services: (deps): ${name} => ({ ${item} })`,
    );
    const source = parse(wired);
    if (source.statements.some(ts.isModuleDeclaration)) return wired;
    // The type first, then the manifest that uses it.
    const manifest = source.statements.find(
        (node) => ts.isVariableStatement(node) || ts.isExportAssignment(node),
    );
    const at = manifest?.getStart() ?? wired.length;
    const declaration = `declare module '@dekui/desktop-shell' {
    interface Services extends ${name} {}
}

`;
    return addImport(
        `${wired.slice(0, at)}${declaration}${wired.slice(at)}`,
        `import type { ${name} } from '${from}';`,
    );
}

/** Adds a member to the interface of that name. */
export function addMember(code: string, name: string, member: string): string {
    const known = parse(code)
        .statements.filter(ts.isInterfaceDeclaration)
        .find((node) => node.name.text === name);
    if (known === undefined) throw new CliError(`no interface "${name}" to extend`);
    const at = known.end - 1;
    return `${code.slice(0, at)}    ${member};\n${code.slice(at)}`;
}

/** Adds to the object or array literal that a constant holds. */
export function addToConst(code: string, name: string, item: string): string {
    const value = valueOfConst(parse(code), name);
    const node = value === undefined ? undefined : unwrap(value);
    if (node === undefined || !isList(node)) throw new CliError(`no list "${name}" to extend`);
    return append(code, node, item);
}

/** The keys of the object a constant holds. */
export function keysOfConst(code: string, name: string): string[] {
    const value = valueOfConst(parse(code), name);
    const node = value === undefined ? undefined : unwrap(value);
    if (node === undefined || !ts.isObjectLiteralExpression(node)) return [];
    return node.properties.map(keyOf).filter((key) => key !== undefined);
}

/** After the last import, or below the file comment; Prettier sorts them. */
export function addImport(code: string, line: string): string {
    const last = parse(code).statements.filter(ts.isImportDeclaration).at(-1);
    if (last !== undefined) {
        return `${code.slice(0, last.end)}\n${line}${code.slice(last.end)}`;
    }
    const comment = /^\s*\/\*[\s\S]*?\*\/\n?/.exec(code)?.[0] ?? '';
    return `${comment}${line}\n\n${code.slice(comment.length)}`;
}

/** What a manifest already claims, to refuse a clash instead of silently overriding it. */
export function describeManifest(code: string): ManifestSummary {
    const object = defaultExport(code);
    const services = container(object, 'services');
    const routes = container(object, 'routes');
    const text = (node: ts.Node, key: string): string | undefined => {
        const value = valueOf(node, key);
        return value !== undefined && ts.isStringLiteral(value) ? value.text : undefined;
    };
    return {
        id: text(object, 'id'),
        services: services === null ? [] : itemsOf(services).map(keyOf),
        routes: (routes === null ? [] : [...itemsOf(routes)]).map((route) => ({
            name: text(route, 'name'),
            path: text(route, 'path'),
        })),
    };
}
