// The rules of the project, without fixing anything: types, lint, style order, format, file names,
// where interfaces, types and constants stand, and repeated style values of the package it is started
// in. What breaks one is printed and the command fails, so `pnpm build` and `git commit` stop there.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { styleText } from 'node:util';

import { LINTED_GLOB, STYLES_GLOB } from './constants/source-folders.constants.ts';
import { misplacedDeclarations } from './declarations.util.ts';
import { badFileNames } from './file-names.util.ts';
import type { ICheckOptions } from './interfaces/check-options.interface.ts';
import type { ICheckStep } from './interfaces/check-step.interface.ts';
import { nestedWorkspaces, sourceFolders } from './own-files.util.ts';
import { repeatedStyles } from './repeated-styles.util.ts';

const bin = fileURLToPath(new URL('../../../node_modules/.bin', import.meta.url));
/**
 * `nested` are the workspaces inside the one at `root`, which are checked by themselves. `alsoTypesOf` is
 * the application a context belongs to: a change in one context can break the types of another.
 */
function stepsOf(root: string, nested: string[], alsoTypesOf?: string): ICheckStep[] {
    const own = existsSync(join(root, 'src')) ? LINTED_GLOB : '**/*.ts';
    return [
        ...['.', 'tests', 'scripts']
            .filter((folder) => existsSync(join(root, folder, 'tsconfig.json')))
            .map((folder) => ({
                name: folder === '.' ? 'types' : `types: ${folder}`,
                command: 'tsc',
                args: ['--pretty', '-p', folder],
            })),
        ...(alsoTypesOf === undefined
            ? []
            : [
                  {
                      name: 'types: application',
                      command: 'tsc',
                      args: ['--pretty', '-p', alsoTypesOf],
                  },
              ]),
        {
            name: 'lint',
            command: 'eslint',
            args: [
                '--color',
                '--max-warnings',
                '0',
                ...nested.flatMap((folder) => ['--ignore-pattern', `${folder}/**`]),
                own,
            ],
        },
        // Not every package has styles.
        {
            name: 'style order',
            command: 'stylelint',
            args: ['--color', '--allow-empty-input', STYLES_GLOB],
        },
        {
            name: 'format',
            command: 'prettier',
            args: [
                '--check',
                '--log-level',
                'warn',
                '--no-error-on-unmatched-pattern',
                own,
                STYLES_GLOB,
                ...nested.map((folder) => `!${folder}/**`),
            ],
        },
    ];
}

/** Resolves to what the command printed, or to null when it found nothing wrong. */
function run(
    { command, args }: ICheckStep,
    root: string,
    signal?: AbortSignal,
): Promise<string | null> {
    return new Promise((resolve) => {
        const child = spawn(join(bin, command), args, {
            cwd: root,
            // Windows needs a shell to run the .cmd shim.
            shell: process.platform === 'win32',
            ...(signal === undefined ? {} : { signal }),
        });
        let output = '';
        const read = (chunk: Buffer): void => {
            output += chunk.toString();
        };
        child.stdout.on('data', read);
        child.stderr.on('data', read);
        child.on('error', (error) => {
            resolve(error.message);
        });
        child.on('close', (code) => {
            resolve(code === 0 ? null : output);
        });
    });
}

/**
 * Runs every step for the workspace at `root`, so one report names everything there is to fix. The
 * workspaces inside it are left out: one process over a whole application runs out of memory as it grows.
 */
export async function check({
    signal,
    root = process.cwd(),
    alsoTypesOf,
}: ICheckOptions = {}): Promise<boolean> {
    const nested = nestedWorkspaces(root);
    const results = await Promise.all(
        stepsOf(root, nested, alsoTypesOf).map(async (step) => ({
            name: step.name,
            problem: await run(step, root, signal),
        })),
    );
    if (signal?.aborted === true) return false;
    const misnamed = badFileNames(root, sourceFolders(root), nested);
    results.push({
        name: 'file names',
        problem: misnamed.length === 0 ? null : misnamed.join('\n'),
    });
    const misplaced = misplacedDeclarations(root, nested);
    results.push({
        name: 'declarations',
        problem: misplaced.length === 0 ? null : misplaced.join('\n'),
    });
    const repeated = await repeatedStyles(root);
    results.push({
        name: 'style values',
        problem: repeated.length === 0 ? null : repeated.join('\n'),
    });
    const failed = results.filter(({ problem }) => problem !== null);
    for (const { name, problem } of failed) {
        console.error(`${styleText(['red', 'bold'], `✖ ${name}`)}\n${problem ?? ''}`);
    }
    console.log(
        failed.length === 0
            ? styleText(
                  'green',
                  '✔ types, lint, style order, format, file names, declarations and style values',
              )
            : styleText('red', `✖ ${failed.map(({ name }) => name).join(', ')}`),
    );
    return failed.length === 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    process.exitCode = (await check()) ? 0 : 1;
}
