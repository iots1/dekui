/**
 * Turborepo knows what a change reaches from package.json alone. An import it does not name would
 * leave the tests of whoever imports out of the run, so each one has to be named.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

import { SOURCE_FOLDERS } from './constants/source-folders.constants.ts';
import { filesIn, importsOf } from './imports.util.ts';

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

function readPackage(folder: string): { name: string; uses: string[] } {
    const parsed: unknown = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
    const known = isRecord(parsed) ? parsed : {};
    const uses = [known['dependencies'], known['devDependencies']]
        .filter(isRecord)
        .flatMap(Object.keys);
    return { name: typeof known['name'] === 'string' ? known['name'] : folder, uses };
}

/** The folder of the workspace that `file` belongs to, `root` at the furthest. */
function ownerOf(file: string, root: string): string {
    let folder = dirname(file);
    while (folder !== root && !existsSync(join(folder, 'package.json'))) folder = dirname(folder);
    return folder;
}

export function unnamedLinks(appRoot: string): string[] {
    const root = resolve(appRoot);
    if (!existsSync(join(root, 'package.json'))) return [];
    return SOURCE_FOLDERS.map((folder) => join(root, folder))
        .filter((folder) => existsSync(folder))
        .flatMap(filesIn)
        .flatMap((file) => {
            const owner = ownerOf(file, root);
            return importsOf(file).flatMap(({ from }) => {
                if (!from.startsWith('.')) return [];
                const target = resolve(dirname(file), from);
                if (!target.startsWith(`${root}${sep}`)) return [];
                const used = ownerOf(target, root);
                if (used === owner) return [];
                const { name } = readPackage(used);
                if (readPackage(owner).uses.includes(name)) return [];
                const path = relative(root, file).split(sep).join('/');
                return [`${path} imports '${from}': name ${name} in the package.json of its own`];
            });
        });
}
