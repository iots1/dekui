/** How a hook reads what Claude Code sends it, and runs git and the project's tools. */
import { spawnSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { text } from 'node:stream/consumers';

import { parseHookInput } from './hook.util.ts';
import type { IHookInput } from './interfaces/hook-input.interface.ts';
import type { IOutcome } from './interfaces/outcome.interface.ts';

export const readHookInput = async (): Promise<IHookInput> =>
    parseHookInput(await text(process.stdin));

export function run(
    command: string,
    args: string[],
    cwd: string,
    env: Readonly<Record<string, string>> = {},
): IOutcome {
    const { status, stdout, stderr, error } = spawnSync(command, args, {
        cwd,
        env: { ...process.env, ...env },
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
    });
    if (error !== undefined) return { status: null, stdout: '', stderr: error.message };
    return { status, stdout, stderr };
}

/** A tool installed in the checkout being checked, which may be a worktree. */
export const bin = (root: string, name: string): string => join(root, 'node_modules', '.bin', name);

/** The checkout that holds `folder`, or null outside of git. */
export function repositoryRoot(folder: string): string | null {
    const { status, stdout } = run('git', ['rev-parse', '--show-toplevel'], folder);
    return status === 0 ? stdout.trim() : null;
}

/** The checkout of a file and its path in there, whether or not the file exists yet. */
export function locate(file: string): { root: string; path: string } | null {
    let folder = dirname(file);
    while (!existsSync(folder) && folder !== dirname(folder)) folder = dirname(folder);
    // git reports the real path, so a path through a symlink has to be resolved to compare.
    const real = realpathSync(folder);
    const root = repositoryRoot(real);
    return root === null
        ? null
        : {
              root,
              path: relative(root, join(real, relative(folder, file)))
                  .split(sep)
                  .join('/'),
          };
}
