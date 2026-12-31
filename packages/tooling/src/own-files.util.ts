/**
 * Which files belong to a workspace. The contexts of an application are workspaces inside its folder:
 * each is checked by itself, so the application leaves them out.
 */
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

import { SOURCE_FOLDERS } from './constants/source-folders.constants.ts';
import { filesIn, isPassedOver } from './imports.util.ts';

/** The folders below `root` that have a package.json of their own, from there. */
export function nestedWorkspaces(root: string, folder: string = ''): string[] {
    return readdirSync(join(root, folder), { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && !isPassedOver(entry.name))
        .flatMap(({ name }) => {
            const path = folder === '' ? name : `${folder}/${name}`;
            return existsSync(join(root, path, 'package.json'))
                ? [path]
                : nestedWorkspaces(root, path);
        });
}

/** A context has no src/: its modules stand in its own folder. */
export const sourceFolders = (root: string): readonly string[] =>
    existsSync(join(root, 'src')) ? SOURCE_FOLDERS : ['.'];

/** The .ts files under `folders` of `root`, without those of the workspaces inside it. */
export function ownFiles(
    root: string,
    folders: readonly string[],
    nested: string[] = nestedWorkspaces(root),
): string[] {
    return folders
        .map((folder) => join(root, folder))
        .filter((folder) => existsSync(folder))
        .flatMap(filesIn)
        .filter((file) => {
            const path = relative(root, file).split(sep).join('/');
            return !nested.some((inner) => path.startsWith(`${inner}/`));
        });
}

/** The folder of the workspace that `file` belongs to, `root` at the furthest. */
export function workspaceOf(file: string, root: string): string {
    let folder = dirname(file);
    while (folder !== root && !existsSync(join(folder, 'package.json'))) folder = dirname(folder);
    return folder;
}
