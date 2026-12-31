/** An interface, a type alias or a constant stands in a file of its own, in a folder for its kind. */
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';
import ts from 'typescript';

import {
    CONSTANT_NAME,
    CONSTANTS_FILE,
    INTERFACES_EXTENDED_BY_APPS,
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

/** A constant outside constants/, or something else inside it. */
function constantProblems(file: string, source: ts.SourceFile): string[] {
    const name = basename(file);
    if (CONSTANTS_FILE.test(name)) {
        const isOnlyConstants = source.statements.every(
            (node) =>
                ts.isImportDeclaration(node) ||
                (isConst(node) && namesOf(node).every((word) => CONSTANT_NAME.test(word))),
        );
        return isOnlyConstants ? [] : ['holds constants in UPPER_SNAKE_CASE, and nothing else'];
    }
    // The words of a module, THAI, have a file of their own already.
    if (TEXT_FILE.test(name)) return [];
    return source.statements
        .filter(isConst)
        .flatMap(namesOf)
        .filter((word) => CONSTANT_NAME.test(word))
        .map((word) => `declares ${word}: a constant goes in constants/`);
}

/** What a file declares that it may not, or does not hold that its name promises. */
export function declarationProblems(file: string): string[] {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.ESNext);
    // What stands inside `declare module` extends another package's type, and stays there.
    const declared = source.statements.filter(
        (node) => ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node),
    );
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
