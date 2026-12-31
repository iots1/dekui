/** Which file a URL of the dev server stands for. */
import { statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

import { PACKAGES_URL_PATH } from './constants/serve.constants.ts';

/**
 * The file a URL stands for. Throws when there is none, or it is not to be served. A null
 * `packages` means that /packages/ is a folder of `root`, as in the built site.
 */
export function fileFor(url: string, root: string, packages: string | null): string {
    const { pathname } = new URL(url, 'http://localhost');
    const isPackage = packages !== null && pathname.startsWith(PACKAGES_URL_PATH);
    // Ends in a separator, or a folder whose name only starts the same would pass.
    const base = join(resolve(isPackage ? packages : root), sep);
    // Decoded after the URL was parsed, so a %2f can still bring `..` in: the result is compared.
    const path = decodeURIComponent(pathname);
    const file = join(base, isPackage ? path.slice(PACKAGES_URL_PATH.length) : path);
    const isHidden = file
        .slice(base.length)
        .split(sep)
        .some((part) => part.startsWith('.'));
    if (!file.startsWith(base) || isHidden) throw new Error('forbidden');
    if (!statSync(file).isDirectory()) return file;
    const index = join(file, 'index.html');
    statSync(index);
    return index;
}
