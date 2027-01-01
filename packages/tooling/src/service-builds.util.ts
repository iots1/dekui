/** Where a file builds a service, read from its syntax. */
import { readFileSync } from 'node:fs';
import ts from 'typescript';

import { SERVICE_CLASS } from './constants/architecture.constants.ts';
import type { IBuiltService } from './interfaces/built-service.interface.ts';

/** Each name a file imports, by the name it goes by there. */
function importedNames(source: ts.SourceFile): Map<string, IBuiltService> {
    const found = new Map<string, IBuiltService>();
    for (const node of source.statements) {
        if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier)) continue;
        const from = node.moduleSpecifier.text;
        const bindings = node.importClause?.namedBindings;
        if (bindings === undefined) continue;
        if (ts.isNamespaceImport(bindings)) {
            found.set(bindings.name.text, { name: bindings.name.text, from });
            continue;
        }
        for (const { name, propertyName } of bindings.elements) {
            found.set(name.text, { name: (propertyName ?? name).text, from });
        }
    }
    return found;
}

/** `new RoomRepository(…)`, `new Rooms(…)` under another name, and `new api.RoomRepository(…)`. */
export function servicesBuiltIn(file: string): IBuiltService[] {
    const source = ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.ESNext,
        true,
    );
    const imported = importedNames(source);
    const built = ({ expression }: ts.NewExpression): IBuiltService | null => {
        if (ts.isIdentifier(expression)) {
            return imported.get(expression.text) ?? { name: expression.text, from: null };
        }
        if (!ts.isPropertyAccessExpression(expression)) return null;
        const owner = ts.isIdentifier(expression.expression)
            ? imported.get(expression.expression.text)
            : undefined;
        return { name: expression.name.text, from: owner?.from ?? null };
    };
    const found: IBuiltService[] = [];
    const visit = (node: ts.Node): void => {
        const service = ts.isNewExpression(node) ? built(node) : null;
        if (service !== null && SERVICE_CLASS.test(service.name)) found.push(service);
        ts.forEachChild(node, visit);
    };
    visit(source);
    return found;
}
