/**
 * A browser learns what a script imports only once the script has arrived, so it asks for the files
 * of a page level by level, and waits for each. A page that names them all is answered at once.
 */
import { existsSync } from 'node:fs';
import { join, posix } from 'node:path';

import { importsOf } from '../imports.util.ts';
import { MODULE_SCRIPT, PLAIN_PATH } from './constants/preloads.constants.ts';
import { namedFiles } from './site-files.util.ts';

const scriptsOf = (page: string): string[] =>
    [...page.matchAll(MODULE_SCRIPT)].map(([, , file = '']) => posix.normalize(file));

/**
 * The scripts that the page at `site` loads before it runs, but those it starts with: what they
 * import, and what that imports, the nearest first. An `import()` is left out, with all that only it
 * reaches: its file is asked for when somebody needs it. Each is a path from the site.
 */
export function loadedWith(site: string, page: string): string[] {
    const named = namedFiles(page);
    // A script of the page that is not there is reported by missingFiles, which the build asks next.
    const started = scriptsOf(page).filter((script) => existsSync(join(site, script)));
    const found = new Set(started);
    // A set hands on what is added while it is walked, so each file is read once, in the order found.
    for (const script of found) {
        for (const { from, isOnDemand } of importsOf(join(site, script))) {
            const path = from.startsWith('.')
                ? posix.join(posix.dirname(script), from)
                : named.get(from);
            if (isOnDemand || path === undefined) continue;
            const file = posix.normalize(path);
            // An address elsewhere is no file of the site, and a file that is missing is reported too.
            if (file.endsWith('.js') && existsSync(join(site, file))) found.add(file);
        }
    }
    return [...found].filter((file) => !started.includes(file));
}

/** The page with a link for each of `files`, before the script it starts with. */
export function withPreloads(page: string, files: readonly string[]): string {
    const [script] = page.matchAll(MODULE_SCRIPT);
    // Without its links the page still works, only slower: nobody would notice that they are gone.
    if (script === undefined) {
        throw new Error(
            'The page has no <script type="module" src="…"> to put its preloads before.',
        );
    }
    const unfit = files.find((file) => !PLAIN_PATH.test(file));
    if (unfit !== undefined) throw new Error(`${unfit} cannot stand in a link as it is.`);
    const [, indent = ''] = script;
    const links = files.map((file) => `${indent}<link rel="modulepreload" href="${file}" />\n`);
    return `${page.slice(0, script.index)}${links.join('')}${page.slice(script.index)}`;
}
