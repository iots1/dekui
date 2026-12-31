// Claude Code `Stop` hook: a turn that leaves changes behind does not end before `check` (types,
// lint, style order, format, file names, declarations, style values) and `test` pass. A failure goes
// back to Claude, and the fix is verified again, for MAX_ROUNDS rounds; then the turn may end and the
// user is told that it is still red.
import { createHash } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

import { MAX_ROUNDS, VERIFY_SHOWN_LINES } from './constants/verify.constants.ts';
import { needsVerify, nextRound } from './hook.util.ts';
import { bin, readHookInput, repositoryRoot, run } from './process.service.ts';

/** Tracked and untracked files that differ from the last commit. */
function changedPaths(root: string): string[] {
    const args = ['status', '--porcelain', '--untracked-files=all', '--no-renames', '-z'];
    // Each entry is `XY path`.
    return run('git', args, root)
        .stdout.split('\0')
        .filter((entry) => entry !== '')
        .map((entry) => entry.slice(3));
}

/** Each stop is a process of its own, so the round is kept in a file of the session. */
function roundFile(session: string): string {
    const id = createHash('sha256').update(session).digest('hex').slice(0, 16);
    return join(tmpdir(), `dekui-verify-${id}`);
}

function readRound(file: string): number {
    try {
        const round = Number(readFileSync(file, 'utf8'));
        return Number.isInteger(round) ? round : 0;
    } catch {
        return 0;
    }
}

async function verify(): Promise<number> {
    const { cwd, session_id, stop_hook_active } = await readHookInput();
    const file = roundFile(session_id);
    const root = repositoryRoot(cwd);
    if (root === null || !needsVerify(changedPaths(root))) {
        rmSync(file, { force: true });
        return 0;
    }

    const args = ['run', 'check', 'test', '--continue', '--output-logs=errors-only'];
    // As CI runs it: what is green only here would break `main`.
    const { status, stdout, stderr } = run(bin(root, 'turbo'), args, root, { CI: 'true' });
    if (status === null) {
        console.error(`verify could not run turbo: ${stderr}`);
        return 1;
    }
    const round = status === 0 ? null : nextRound(stop_hook_active, readRound(file));
    if (round === null) {
        rmSync(file, { force: true });
        if (status !== 0) {
            const systemMessage = `verify: still failing after ${MAX_ROUNDS} rounds. Run \`pnpm check && CI=true pnpm test\`.`;
            console.log(JSON.stringify({ systemMessage }));
        }
        return 0;
    }

    writeFileSync(file, String(round));
    const output = stripVTControlCharacters(`${stdout}\n${stderr}`).trimEnd().split('\n');
    console.error(
        [
            `verify, round ${round} of ${MAX_ROUNDS}: \`pnpm check && CI=true pnpm test\` fails.`,
            'Fix the cause, never the assertion or the rule. It is verified again when you stop.',
            ...(round === MAX_ROUNDS
                ? ['This is the last round: if it cannot be fixed, tell the user what still fails.']
                : []),
            ...output.slice(-VERIFY_SHOWN_LINES),
        ].join('\n'),
    );
    return 2;
}

process.exitCode = await verify();
