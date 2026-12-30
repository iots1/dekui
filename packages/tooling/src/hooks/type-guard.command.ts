// Claude Code `PostToolUse` hook for Write and Edit: lints the file just written, so a missing return
// type, an `any` or an unsafe `as` is fixed before more code is built on it. Exit 2 hands the findings
// back to Claude; any other failure is only shown to the user.
import { existsSync, readFileSync } from 'node:fs';

import { NEW_LINE_RULE } from './constants/lint.constants.ts';
import { addedLines, isLinted, parseFindings, relevantFindings } from './hook.util.ts';
import { bin, locate, readHookInput, run } from './process.service.ts';

/** The lines of `path` that the last commit does not have. */
function newLines(root: string, path: string): Set<number> {
    const isTracked = run('git', ['ls-files', '--error-unmatch', '--', path], root).status === 0;
    if (isTracked) {
        const args = ['diff', 'HEAD', '--unified=0', '--no-color', '--no-ext-diff', '--', path];
        return addedLines(run('git', args, root).stdout);
    }
    const { length } = readFileSync(`${root}/${path}`, 'utf8').split('\n');
    return new Set(Array.from({ length }, (_, index) => index + 1));
}

async function guard(): Promise<number> {
    const { file_path } = await readHookInput();
    if (file_path === null || !existsSync(file_path)) return 0;
    const located = locate(file_path);
    if (located === null || !isLinted(located.path)) return 0;
    const { root, path } = located;

    const args = ['--format', 'json', '--no-warn-ignored', '--rule', `${NEW_LINE_RULE}: error`];
    const { status, stdout, stderr } = run(bin(root, 'eslint'), [...args, path], root);
    // 1 means findings; anything else but 0 means ESLint itself did not run.
    if (status !== 0 && status !== 1) {
        console.error(`type-guard could not lint ${path}:\n${stderr}`);
        return 1;
    }
    const found = relevantFindings(parseFindings(stdout), newLines(root, path));
    if (found.length === 0) return 0;

    const list = found.map(
        ({ line, column, message, rule }) =>
            `  ${path}:${line}:${column} ${message} (${rule ?? 'parse error'})`,
    );
    console.error(
        [
            'type-guard: fix the code, never the rule.',
            ...list,
            'For `as`, narrow with a type guard (`value is Type`) or type the source instead.',
        ].join('\n'),
    );
    return 2;
}

process.exitCode = await guard();
