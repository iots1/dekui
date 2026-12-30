/** An interface or a type alias stands in a file of its own, in a folder for its kind. */
import { readFileSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import ts from 'typescript';

import { pascal } from './generate/names.util.ts';

/** Applications add to these by name, through `declare module`, so they take no prefix. */
const EXTENDED_BY_APPS = ['Services'];
const SHAPE_FILE = /^(.+)\.(interface|type)\.ts$/;

/** What a file declares that it may not, or does not hold that its name promises. */
export function declarationProblems(file: string): string[] {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.ESNext);
    // What stands inside `declare module` extends another package's type, and stays there.
    const declared = source.statements.filter(
        (node) => ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node),
    );
    const [, stem = '', kind] = SHAPE_FILE.exec(basename(file)) ?? [];
    if (kind === undefined) {
        return declared.map((node) => {
            const folder = ts.isInterfaceDeclaration(node) ? 'interfaces' : 'types';
            return `declares ${node.name.text}: it goes in a file of its own in ${folder}/`;
        });
    }
    const plain = pascal(stem);
    const isPrefixed = kind === 'interface' && !EXTENDED_BY_APPS.includes(plain);
    const expected = `${isPrefixed ? 'I' : ''}${plain}`;
    const [only, ...more] = declared;
    const isExpected =
        only !== undefined &&
        more.length === 0 &&
        only.name.text === expected &&
        ts.isInterfaceDeclaration(only) === (kind === 'interface');
    return isExpected ? [] : [`holds one ${kind}, named ${expected}`];
}

/** The files under src/ of the package at `root` that break the rule. */
export async function misplacedDeclarations(root: string): Promise<string[]> {
    const entries = await readdir(join(root, 'src'), {
        recursive: true,
        withFileTypes: true,
    }).catch(() => []);
    return entries
        .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
        .flatMap((entry) => {
            const file = join(entry.parentPath, entry.name);
            const kind = SHAPE_FILE.exec(entry.name)?.[2];
            const folder = kind === undefined ? undefined : `${kind}s`;
            const isAstray = folder !== undefined && basename(dirname(file)) !== folder;
            const problems = [
                ...declarationProblems(file),
                ...(isAstray ? [`belongs in ${folder}/`] : []),
            ];
            return problems.map((why) => `${file} ${why}`);
        });
}
