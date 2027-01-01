/** What the files of a folder import, read from their syntax. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

import { WHOLE_MODULE } from './constants/imports.constants.ts';
import type { IImported } from './interfaces/imported.interface.ts';

/** Folders that hold no source of the workspace they stand in. */
export const isPassedOver = (name: string): boolean =>
    name === 'node_modules' || name === 'dist' || name.startsWith('.');

/**
 * The .ts files below `folder`. Never into node_modules/: there the workspaces of an application link
 * to each other, and a walk that follows the links does not end.
 */
export function filesIn(folder: string): string[] {
    return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
        const path = join(folder, entry.name);
        if (entry.isDirectory()) return isPassedOver(entry.name) ? [] : filesIn(path);
        return entry.isFile() && entry.name.endsWith('.ts') ? [path] : [];
    });
}

/** `* as x`, `export *` and a bare import name nothing, and reach everything. */
function takesAll(node: ts.ImportDeclaration | ts.ExportDeclaration): boolean {
    if (ts.isExportDeclaration(node)) {
        return node.exportClause === undefined || ts.isNamespaceExport(node.exportClause);
    }
    const bindings = node.importClause?.namedBindings;
    return (
        node.importClause === undefined ||
        (bindings !== undefined && ts.isNamespaceImport(bindings))
    );
}

const isImportCall = (node: ts.Node): node is ts.CallExpression =>
    ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword;

/**
 * The path of each `import()` that is worked out when it runs, as it is written: nothing can say what
 * it reaches. A template without `${…}` is a path like a quoted one.
 */
export function unfollowedImportsOf(file: string): string[] {
    const code = readFileSync(file, 'utf8');
    const source = ts.createSourceFile(file, code, ts.ScriptTarget.ESNext, true);
    const found: string[] = [];
    const visit = (node: ts.Node): void => {
        if (isImportCall(node)) {
            const [argument] = node.arguments;
            if (argument !== undefined && !ts.isStringLiteralLike(argument)) {
                found.push(argument.getText(source));
            }
        }
        ts.forEachChild(node, visit);
    };
    visit(source);
    return found;
}

/** `import`, `export … from` and `import()` of one file. */
export const importsOf = (file: string): IImported[] => importsIn(file, readFileSync(file, 'utf8'));

/** The same of code that is not written yet; `file` is its name. */
export function importsIn(file: string, code: string): IImported[] {
    const source = ts.createSourceFile(file, code, ts.ScriptTarget.ESNext, true);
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
            const whole = takesAll(node) ? [WHOLE_MODULE] : [];
            const names = [
                ...elements.map((element) => (element.propertyName ?? element.name).text),
                ...whole,
            ];
            if (clause?.name !== undefined) names.push(clause.name.text);
            const values = isTypeOnly
                ? []
                : [
                      ...elements
                          .filter((element) => !element.isTypeOnly)
                          .map((element) => (element.propertyName ?? element.name).text),
                      ...(clause?.name === undefined ? [] : [clause.name.text]),
                      ...whole,
                  ];
            found.push({ from: node.moduleSpecifier.text, values, names, isOnDemand: false });
        } else if (isImportCall(node)) {
            const [argument] = node.arguments;
            if (argument !== undefined && ts.isStringLiteralLike(argument)) {
                found.push({
                    from: argument.text,
                    values: [WHOLE_MODULE],
                    names: [WHOLE_MODULE],
                    isOnDemand: true,
                });
            }
        }
        ts.forEachChild(node, visit);
    };
    visit(source);
    return found;
}
