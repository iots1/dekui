/** What the Claude Code hooks decide, apart from the processes they start. */

export interface HookInput {
    cwd: string;
    session_id: string;
    /** The file a Write or an Edit touched. */
    file_path: string | null;
    /** True when this stop follows one that a hook has already blocked. */
    stop_hook_active: boolean;
}

export interface Finding {
    rule: string | null;
    line: number;
    column: number;
    message: string;
}

/** A rule the project does not switch on, because older code still breaks it. */
export const NEW_LINE_RULE = '@typescript-eslint/no-unsafe-type-assertion';

/** How many times in a row a failing `verify` sends Claude back to fix it. */
export const MAX_ROUNDS = 3;

const LINTED = /^(apps|packages)\/[^/]+\/(src|mock|tests|scripts|\.storybook)\/.+\.ts$/;
const VERIFIED =
    /^(apps\/|packages\/|(tsconfig\.base|package|turbo)\.json$|eslint\.config\.mjs$|\.prettierrc\.cjs$|pnpm-(lock|workspace)\.yaml$)/;
const HUNK = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const isList = (value: unknown): value is unknown[] => Array.isArray(value);

export function parseHookInput(json: string): HookInput {
    const parsed: unknown = JSON.parse(json);
    const input = isRecord(parsed) ? parsed : {};
    const tool = isRecord(input['tool_input']) ? input['tool_input'] : {};
    return {
        cwd: typeof input['cwd'] === 'string' ? input['cwd'] : process.cwd(),
        session_id: typeof input['session_id'] === 'string' ? input['session_id'] : 'unknown',
        file_path: typeof tool['file_path'] === 'string' ? tool['file_path'] : null,
        stop_hook_active: input['stop_hook_active'] === true,
    };
}

/** `path` is relative to the repository, with forward slashes. */
export const isLinted = (path: string): boolean => LINTED.test(path);

export const needsVerify = (paths: string[]): boolean => paths.some((path) => VERIFIED.test(path));

/**
 * The round a failure starts, or null when the rounds are used up. `previous` is the round of the
 * last failure; it counts only while Claude is still answering that failure.
 */
export function nextRound(isFollowUp: boolean, previous: number): number | null {
    const round = isFollowUp ? previous + 1 : 1;
    return round > MAX_ROUNDS ? null : round;
}

/** The line numbers a `git diff --unified=0` added or changed. */
export function addedLines(diff: string): Set<number> {
    const lines = new Set<number>();
    for (const row of diff.split('\n')) {
        const hunk = HUNK.exec(row);
        if (hunk === null) continue;
        const start = Number(hunk[1]);
        const count = Number(hunk[2] ?? 1);
        for (let line = start; line < start + count; line += 1) lines.add(line);
    }
    return lines;
}

/** The messages of `eslint --format json`. */
export function parseFindings(json: string): Finding[] {
    const report: unknown = JSON.parse(json);
    if (!isList(report)) return [];
    return report.flatMap((file) => {
        if (!isRecord(file) || !isList(file['messages'])) return [];
        return file['messages'].filter(isRecord).map((found) => ({
            rule: typeof found['ruleId'] === 'string' ? found['ruleId'] : null,
            line: typeof found['line'] === 'number' ? found['line'] : 0,
            column: typeof found['column'] === 'number' ? found['column'] : 0,
            message: typeof found['message'] === 'string' ? found['message'] : '',
        }));
    });
}

/** Every finding of the project's own rules, and of the extra rule only those on new lines. */
export const relevantFindings = (found: Finding[], added: Set<number>): Finding[] =>
    found.filter((finding) => finding.rule !== NEW_LINE_RULE || added.has(finding.line));
