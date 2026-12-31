/**
 * The generator writes a file of shared/ only when it is missing: an application may have edited it.
 * One that is not as it would be written now may lack what a new page takes from it.
 */
import { posix } from 'node:path';

import { importsIn } from '../imports.util.ts';
import { summaryOf } from './declaration-summary.util.ts';
import { formatAs } from './format.util.ts';
import type { IDifferingFile } from './interfaces/differing-file.interface.ts';
import type { IPlanReader } from './interfaces/plan-reader.interface.ts';
import type { IWrittenFile } from './interfaces/written-file.interface.ts';
import { sharedFiles } from './shared-templates.util.ts';

const unixLines = (code: string): string => code.replaceAll('\r\n', '\n');

/** By path, the names that the written files import from below `shared`. */
function takenFrom(shared: string, written: readonly IWrittenFile[]): Map<string, Set<string>> {
    const taken = new Map<string, Set<string>>();
    for (const { path, content } of written) {
        if (!path.endsWith('.ts')) continue;
        for (const { from, names } of importsIn(path, content)) {
            if (!from.startsWith('.')) continue;
            const target = posix.join(posix.dirname(path), from);
            if (!target.startsWith(`${shared}/`)) continue;
            taken.set(target, new Set([...(taken.get(target) ?? []), ...names]));
        }
    }
    return taken;
}

export async function differingShared(
    plan: IPlanReader,
    shared: string,
    written: readonly IWrittenFile[],
): Promise<IDifferingFile[]> {
    const taken = takenFrom(shared, written);
    const found: IDifferingFile[] = [];
    for (const [file, template] of Object.entries(sharedFiles)) {
        const path = `${shared}/${file}`;
        const names = taken.get(path);
        // What the plan creates is read from the plan, and is the template.
        if (names === undefined || !plan.exists(path)) continue;
        const current = await formatAs(path, template);
        if (unixLines(await plan.read(path)) === unixLines(current)) continue;
        found.push({ path, needs: [...names].sort().map((name) => summaryOf(current, name)) });
    }
    return found;
}

/** What `pnpm gen` says about them, or '' when there is nothing to say. */
export function differingNote(files: readonly IDifferingFile[]): string {
    if (files.length === 0) return '';
    const listed = files.flatMap(({ path, needs }) => [
        `  ${path}`,
        ...needs.map((need) => `      needed: ${need}`),
    ]);
    return [
        'Left as they are, though they differ from what the generator writes now:',
        ...listed,
        'A file that was edited on purpose may have all of this. Where pnpm check says it does not,',
        'bring the file up to date by hand.',
    ].join('\n');
}
