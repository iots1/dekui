/** Turns one .ts file into the JavaScript a browser runs. Types are checked by `pnpm typecheck`. */
import { readFileSync, statSync } from 'node:fs';
import ts from 'typescript';

const compilerOptions: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.ESNext,
    verbatimModuleSyntax: true,
    // The browser's debugger then shows the TypeScript as it was written.
    inlineSourceMap: true,
    inlineSources: true,
};

const compiled = new Map<string, { changedAt: number; code: string }>();

/** Compiled again only when the file has changed. */
export function compile(file: string): string {
    const changedAt = statSync(file).mtimeMs;
    const known = compiled.get(file);
    if (known?.changedAt === changedAt) return known.code;
    const source = readFileSync(file, 'utf8');
    const code = ts.transpileModule(source, { compilerOptions, fileName: file }).outputText;
    compiled.set(file, { changedAt, code });
    return code;
}
