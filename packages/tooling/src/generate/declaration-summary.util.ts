/** What a file declares under a name, said short enough to compare with a file by eye. */
import ts from 'typescript';

const oneLine = (code: string): string =>
    code.replace(/\s+/g, ' ').replaceAll('( ', '(').replace(/,? \)/g, ')').trim();

const namesOf = (members: ts.NodeArray<ts.TypeElement | ts.ObjectLiteralElementLike>): string =>
    members.flatMap(({ name }) => (name === undefined ? [] : [name.getText()])).join(', ');

/** The object behind `as const`, when the value is one. */
function objectIn(value: ts.Expression | undefined): ts.ObjectLiteralExpression | null {
    if (value === undefined) return null;
    if (ts.isAsExpression(value)) return objectIn(value.expression);
    return ts.isObjectLiteralExpression(value) ? value : null;
}

/**
 * A function by its signature, an object or an interface by its keys, anything else by its name
 * alone.
 */
export function summaryOf(code: string, name: string): string {
    const source = ts.createSourceFile('shared.ts', code, ts.ScriptTarget.ESNext, true);
    for (const node of source.statements) {
        if (ts.isFunctionDeclaration(node) && node.name?.text === name) {
            const signature = code.slice(node.getStart(source), node.body?.getStart(source));
            return oneLine(signature.replace(/^export /, ''));
        }
        if (ts.isInterfaceDeclaration(node) && node.name.text === name) {
            return `${name} with ${namesOf(node.members)}`;
        }
        if (!ts.isVariableStatement(node)) continue;
        for (const declaration of node.declarationList.declarations) {
            if (declaration.name.getText(source) !== name) continue;
            const object = objectIn(declaration.initializer);
            return object === null ? name : `${name} with ${namesOf(object.properties)}`;
        }
    }
    return name;
}
