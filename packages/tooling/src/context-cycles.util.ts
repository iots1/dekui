/**
 * Contexts, or modules of one, that need each other. No file has to import itself back for that, so a
 * check of files alone does not see it: what cannot be taken apart cannot be tested apart either.
 */
import { existsSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

import { MODULES_FOLDER, OPERATIONS_FOLDER } from './constants/placement.constants.ts';
import { filesIn, importsOf } from './imports.util.ts';
import type { ICrossing } from './interfaces/crossing.interface.ts';

/** The way from one to the other along the arrows, both ends included; null when there is none. */
function wayBetween(crossings: ICrossing[], from: string, to: string): string[] | null {
    const ways = [[from]];
    const seen = new Set([from]);
    for (const way of ways) {
        const here = way.at(-1);
        if (here === to) return way;
        for (const { owner, used } of crossings) {
            if (owner !== here || seen.has(used)) continue;
            seen.add(used);
            ways.push([...way, used]);
        }
    }
    return null;
}

/** `depth` is how many folders name a unit: 1 for a context, 2 for a module of it. */
function crossingsIn(modules: string, depth: number): ICrossing[] {
    const unitOf = (path: string): string =>
        relative(modules, path).split(sep).slice(0, depth).join('/');
    return filesIn(modules).flatMap((file) =>
        importsOf(file)
            .filter(({ from }) => from.startsWith('.'))
            .map(({ from }) => ({ file, from, target: resolve(dirname(file), from) }))
            .filter(({ target }) => target.startsWith(`${modules}${sep}`))
            .map(({ from, target }) => ({
                file,
                from,
                owner: unitOf(file),
                used: unitOf(target),
            }))
            .filter(({ owner, used }) => owner !== used),
    );
}

/** Each entry names an import that is part of a circle, and the circle. */
export function contextCycles(appRoot: string): string[] {
    const modules = join(resolve(appRoot), MODULES_FOLDER);
    if (!existsSync(modules)) return [];
    const contexts = crossingsIn(modules, 1);
    // Between two contexts, the circle of the contexts says it already.
    const siblings = crossingsIn(modules, 2).filter(
        ({ owner, used }) => owner.split('/')[0] === used.split('/')[0],
    );
    return [contexts, siblings].flatMap((crossings) =>
        crossings.flatMap(({ file, from, owner, used }) => {
            const back = wayBetween(crossings, used, owner);
            if (back === null) return [];
            const circle = [owner, ...back].join(' → ');
            const path = relative(appRoot, file).split(sep).join('/');
            return [
                `${path} imports '${from}': ${circle}. Move the code, or put a facade in src/${OPERATIONS_FOLDER}/`,
            ];
        }),
    );
}
