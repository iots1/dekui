/**
 * Code of one context that was written into shared/. It imports no module, so the rules of imports do
 * not see it; what gives it away is that it asks the server, holds a record or is named for a module.
 */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import ts from 'typescript';

import { TEXT_FILE } from './constants/placement.constants.ts';
import {
    RECORD_KEY,
    RESOURCE_PATH,
    SERVER_NAMES,
    STORED_VALUE,
} from './constants/shared-content.constants.ts';
import { singular } from './generate/names.util.ts';

/** 'toGuestDraft', 'GUEST_FORM' and 'guest-form' -> '-guest-…-', to look for whole words in. */
const wordsOf = (name: string): string =>
    `-${name
        .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
        .replace(/^I(?=[A-Z][a-z])/, '')
        .replaceAll('_', '-')
        .toLowerCase()}-`;

/** The module that `name` is named for. */
const moduleIn = (name: string, modules: readonly string[]): string | undefined =>
    modules.find((module) =>
        [module, singular(module)].some((word) => wordsOf(name).includes(`-${word}-`)),
    );

/** The names a file declares for others to use, not those inside a function. */
const declaredIn = (source: ts.SourceFile): string[] =>
    source.statements.flatMap((node) => {
        if (ts.isVariableStatement(node)) {
            return node.declarationList.declarations.flatMap(({ name }) =>
                ts.isIdentifier(name) ? [name.text] : [],
            );
        }
        const isNamed =
            ts.isFunctionDeclaration(node) ||
            ts.isClassDeclaration(node) ||
            ts.isInterfaceDeclaration(node) ||
            ts.isTypeAliasDeclaration(node);
        return isNamed && node.name !== undefined ? [node.name.text] : [];
    });

function dataProblem(node: ts.Node): string | null {
    if (ts.isIdentifier(node)) {
        if (SERVER_NAMES.includes(node.text)) return `asks the server (${node.text})`;
        return RECORD_KEY.test(node.text) ? `reads a record (${node.text})` : null;
    }
    if (!ts.isStringLiteralLike(node)) return null;
    if (RECORD_KEY.test(node.text)) return `reads a record ('${node.text}')`;
    if (STORED_VALUE.test(node.text)) return `knows a stored value ('${node.text}')`;
    return RESOURCE_PATH.test(node.text) ? `knows a path of the server ('${node.text}')` : null;
}

/** Why a file of shared/ belongs to a context instead. `modules` are the modules of the application. */
export function sharedContentProblems(file: string, modules: readonly string[]): string[] {
    const found = new Set<string>();
    const name = basename(file);
    const own = moduleIn(name.split('.')[0] ?? '', modules);
    if (own !== undefined) found.add(`is named for the module "${own}"`);
    // Words on screen may name anything.
    if (!TEXT_FILE.test(name)) {
        const code = readFileSync(file, 'utf8');
        const source = ts.createSourceFile(file, code, ts.ScriptTarget.ESNext, true);
        for (const declared of declaredIn(source)) {
            const module = moduleIn(declared, modules);
            if (module !== undefined) found.add(`declares ${declared}, of the module "${module}"`);
        }
        const visit = (node: ts.Node): void => {
            const problem = ts.isImportDeclaration(node) ? null : dataProblem(node);
            if (problem !== null) found.add(problem);
            ts.forEachChild(node, visit);
        };
        visit(source);
    }
    return [...found].map((why) => `${why}: it goes to the context that owns it`);
}
