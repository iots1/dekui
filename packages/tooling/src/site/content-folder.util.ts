/**
 * The scripts and styles of a built site stand in a folder named for what it holds. A page of an
 * earlier build asks for the folder of that build, so a browser never runs the files of two builds
 * together, and a server may let the folder be kept for as long as it likes.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import {
    FOLDER_NAME_LENGTH,
    IMPORT_MAP_FILE,
    LINK_ATTRIBUTE,
} from './constants/content-folder.constants.ts';
import { ELSEWHERE, IMPORT_MAP, PAGE_LINK } from './constants/site-files.constants.ts';

/** The name for files, each its path and what it holds: the same in whatever order they come. */
export function nameOf(files: readonly (readonly [path: string, content: Uint8Array])[]): string {
    const hash = createHash('sha256');
    for (const [path, content] of files.toSorted(([one], [other]) => (one < other ? -1 : 1))) {
        // With its length, so that no path and content read together as those of other files.
        hash.update(`${path}\0${content.length}\0`).update(content);
    }
    return hash.digest('hex').slice(0, FOLDER_NAME_LENGTH);
}

/** The name for `folder`: the same for the same files, on any computer. */
export function folderNameOf(folder: string): string {
    const files = readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name))
        .map((file) => [relative(folder, file).split(sep).join('/'), readFileSync(file)] as const);
    return nameOf(files);
}

/**
 * `path` as it is once its file stands in `folder`. An address elsewhere, and a file left outside,
 * stay.
 */
function movedInto(folder: string, path: string, isInside: (file: string) => boolean): string {
    if (ELSEWHERE.test(path) || path.startsWith('/')) return path;
    const isFromHere = path.startsWith('./');
    const file = isFromHere ? path.slice('./'.length) : path;
    if (!isInside(file)) return path;
    return `${isFromHere ? './' : ''}${folder}/${file}`;
}

/** The page with each link, and each file of its import map, leading into `folder` where the file is. */
export function withFolder(
    page: string,
    folder: string,
    isInside: (file: string) => boolean,
): string {
    // A link written another way would stay as it is, and lead to a file that has moved.
    const readable = [...page.matchAll(PAGE_LINK)].length;
    if (readable !== [...page.matchAll(LINK_ATTRIBUTE)].length) {
        throw new Error('The page has a link that is not written as href="…" or src="…".');
    }
    // A link ends with its address and a quote: the name of the attribute may read like the address.
    const linked = page.replace(
        PAGE_LINK,
        (link: string, path: string) =>
            `${link.slice(0, -`${path}"`.length)}${movedInto(folder, path, isInside)}"`,
    );
    const [block, files] = IMPORT_MAP.exec(linked) ?? [];
    if (block === undefined || files === undefined) return linked;
    const named = files.replace(
        IMPORT_MAP_FILE,
        (_, before: string, path: string, after: string) =>
            `${before}${movedInto(folder, path, isInside)}${after}`,
    );
    return linked.replace(block, () => block.replace(files, () => named));
}
