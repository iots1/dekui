/** An interface, a type alias or a constant stands in a file of its own, in a folder for its kind. */
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';
import ts from 'typescript';

import {
    CONSTANT_NAME,
    CONSTANTS_FILE,
    GUARD_NAME,
    INTERFACES_EXTENDED_BY_APPS,
    READONLY_FORMS,
    READONLY_TYPES,
    RECORD_FILE,
    SHAPE_FILE,
} from './constants/declarations.constants.ts';
import { TEXT_FILE } from './constants/placement.constants.ts';
import { pascal } from './generate/names.util.ts';
import { ownFiles } from './own-files.util.ts';

const isConst = (node: ts.Statement): node is ts.VariableStatement =>
    ts.isVariableStatement(node) && (node.declarationList.flags & ts.NodeFlags.Const) !== 0;

const namesOf = (node: ts.VariableStatement): string[] =>
    node.declarationList.declarations.flatMap(({ name }) =>
        ts.isIdentifier(name) ? [name.text] : [],
    );

const isReadonlyType = (type: ts.TypeNode): boolean =>
    (ts.isTypeOperatorNode(type) && type.operator === ts.SyntaxKind.ReadonlyKeyword) ||
    (ts.isTypeReferenceNode(type) &&
        ts.isIdentifier(type.typeName) &&
        READONLY_TYPES.includes(type.typeName.text));

/**
 * How to make this constant readonly, or nothing when it is, or holds no object or collection. An
 * annotation is the type of the constant, so `as const` under a mutable one counts for nothing.
 */
function readonlyForm({ type, initializer }: ts.VariableDeclaration): string | undefined {
    if (initializer === undefined || (type !== undefined && isReadonlyType(type))) return undefined;
    let value = initializer;
    while (
        ts.isAsExpression(value) ||
        ts.isSatisfiesExpression(value) ||
        ts.isParenthesizedExpression(value)
    ) {
        const isAsConst = ts.isAsExpression(value) && ts.isConstTypeReference(value.type);
        if (isAsConst && type === undefined) return undefined;
        value = value.expression;
    }
    const literal = ts.isObjectLiteralExpression(value)
        ? READONLY_FORMS.object
        : ts.isArrayLiteralExpression(value)
          ? READONLY_FORMS.array
          : undefined;
    if (literal !== undefined) {
        return type === undefined
            ? `write \`as const\`, or type it ${literal}`
            : `type it ${literal}`;
    }
    if (!ts.isNewExpression(value) || !ts.isIdentifier(value.expression)) return undefined;
    const made = value.expression.text;
    return made === 'Map' || made === 'Set' ? `type it ${READONLY_FORMS[made]}` : undefined;
}

const changeableConstants = (source: ts.SourceFile): string[] =>
    source.statements
        .filter(isConst)
        .flatMap((node) => [...node.declarationList.declarations])
        .flatMap((declaration) => {
            const form = readonlyForm(declaration);
            const name = declaration.name.getText(source);
            return form === undefined ? [] : [`${name} can be changed: ${form}`];
        });

/** A constant outside constants/, or something else or something changeable inside it. */
function constantProblems(file: string, source: ts.SourceFile): string[] {
    const name = basename(file);
    if (CONSTANTS_FILE.test(name)) {
        const isOnlyConstants = source.statements.every(
            (node) =>
                ts.isImportDeclaration(node) ||
                (isConst(node) && namesOf(node).every((word) => CONSTANT_NAME.test(word))),
        );
        const others = isOnlyConstants
            ? []
            : ['holds constants in UPPER_SNAKE_CASE, and nothing else'];
        return [...others, ...changeableConstants(source)];
    }
    // The words of a module, THAI, have a file of their own already.
    if (TEXT_FILE.test(name)) return [];
    return source.statements
        .filter(isConst)
        .flatMap(namesOf)
        .filter((word) => CONSTANT_NAME.test(word))
        .map((word) => `declares ${word}: a constant goes in constants/`);
}

/** A model holds its record and the guards of it, a DTO its shape alone: what is done with them is a rule. */
function recordProblems(source: ts.SourceFile, kind: string, expected: string): string[] {
    const shapes = source.statements.filter(
        (node) => ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node),
    );
    const [only, ...more] = shapes;
    const isExpected =
        only !== undefined &&
        more.length === 0 &&
        only.name.text === (ts.isInterfaceDeclaration(only) ? `I${expected}` : expected);
    const others = source.statements.filter(
        (node) =>
            !ts.isImportDeclaration(node) &&
            node !== only &&
            !(
                kind === 'model' &&
                isConst(node) &&
                namesOf(node).every((name) => GUARD_NAME.test(name))
            ),
    );
    return [
        ...(isExpected ? [] : [`holds one record, named I${expected}`]),
        ...(others.length === 0
            ? []
            : [
                  kind === 'model'
                      ? 'holds its record and the guard of it: a rule goes in a *.usecase.ts'
                      : 'holds a shape alone: what turns it into a record goes in a *.mapper.ts',
              ]),
    ];
}

/** What a file declares that it may not, or does not hold that its name promises. */
export function declarationProblems(file: string): string[] {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.ESNext);
    // What stands inside `declare module` extends another package's type, and stays there.
    const declared = source.statements.filter(
        (node) => ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node),
    );
    const record = RECORD_FILE.exec(file.split(sep).join('/'));
    if (record !== null) {
        const [, model, dto = ''] = record;
        return model === undefined
            ? recordProblems(source, 'dto', `${pascal(dto)}DTO`)
            : recordProblems(source, 'model', pascal(model));
    }
    const [, stem = '', kind] = SHAPE_FILE.exec(basename(file)) ?? [];
    if (kind === undefined) {
        const shapes = declared.map((node) => {
            const folder = ts.isInterfaceDeclaration(node) ? 'interfaces' : 'types';
            return `declares ${node.name.text}: it goes in a file of its own in ${folder}/`;
        });
        return [...shapes, ...constantProblems(file, source)];
    }
    const plain = pascal(stem);
    const isPrefixed = kind === 'interface' && !INTERFACES_EXTENDED_BY_APPS.includes(plain);
    const expected = `${isPrefixed ? 'I' : ''}${plain}`;
    const [only, ...more] = declared;
    const isExpected =
        only !== undefined &&
        more.length === 0 &&
        only.name.text === expected &&
        ts.isInterfaceDeclaration(only) === (kind === 'interface');
    return isExpected ? [] : [`holds one ${kind}, named ${expected}`];
}

/**
 * The files of the workspace at `root` that break the rule: those under src/, or all of a context but
 * its tests, which may declare the shapes they need.
 */
export function misplacedDeclarations(root: string, nested?: string[]): string[] {
    const folder = existsSync(join(root, 'src')) ? 'src' : '.';
    return ownFiles(root, [folder], nested)
        .filter((file) => !relative(root, file).split(sep).includes('tests'))
        .flatMap((file) => {
            const name = basename(file);
            const kind = SHAPE_FILE.exec(name)?.[2];
            const shapes = kind === undefined ? undefined : `${kind}s`;
            const home = CONSTANTS_FILE.test(name) ? 'constants' : shapes;
            const isAstray = home !== undefined && basename(dirname(file)) !== home;
            const problems = [
                ...declarationProblems(file),
                ...(isAstray ? [`belongs in ${home}/`] : []),
            ];
            return problems.map((why) => `${file} ${why}`);
        });
}
