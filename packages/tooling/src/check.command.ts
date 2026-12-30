// The rules of the project, without fixing anything: types, lint, style order, format, file names,
// where interfaces, types and constants stand, and repeated style values of the package it is started
// in. What breaks one is printed and the command fails, so `pnpm build` and `git commit` stop there.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { styleText } from 'node:util';

import { LINTED_GLOB, SOURCE_FOLDERS, STYLES_GLOB } from './constants/source-folders.constants.ts';
import { misplacedDeclarations } from './declarations.util.ts';
import { badFileNames } from './file-names.util.ts';
import { repeatedStyles } from './repeated-styles.util.ts';

const bin = fileURLToPath(new URL('../../../node_modules/.bin', import.meta.url));
const steps: { name: string; command: string; args: string[] }[] = [
    ...['.', 'tests', 'scripts']
        .filter((folder) => existsSync(join(folder, 'tsconfig.json')))
        .map((folder) => ({
            name: folder === '.' ? 'types' : `types: ${folder}`,
            command: 'tsc',
            args: ['--pretty', '-p', folder],
        })),
    { name: 'lint', command: 'eslint', args: ['--color', '--max-warnings', '0', LINTED_GLOB] },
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
            LINTED_GLOB,
            STYLES_GLOB,
        ],
    },
];

/** Resolves to what the command printed, or to null when it found nothing wrong. */
function run(command: string, args: string[], signal?: AbortSignal): Promise<string | null> {
    return new Promise((resolve) => {
        const child = spawn(join(bin, command), args, {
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

/** Runs every step, so one report names everything there is to fix. */
export async function check(signal?: AbortSignal): Promise<boolean> {
    const results = await Promise.all(
        steps.map(async ({ name, command, args }) => ({
            name,
            problem: await run(command, args, signal),
        })),
    );
    if (signal?.aborted === true) return false;
    const misnamed = await badFileNames(process.cwd(), SOURCE_FOLDERS);
    results.push({
        name: 'file names',
        problem: misnamed.length === 0 ? null : misnamed.join('\n'),
    });
    const misplaced = await misplacedDeclarations(process.cwd());
    results.push({
        name: 'declarations',
        problem: misplaced.length === 0 ? null : misplaced.join('\n'),
    });
    const repeated = await repeatedStyles(process.cwd());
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
