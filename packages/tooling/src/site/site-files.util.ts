/**
 * Whether a built site holds every file that it loads. The build copies the parts it knows by name, so
 * a file that comes to import a new one builds, passes its tests, and leaves a page that stays blank.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

import { importsOf } from '../imports.util.ts';
import { ELSEWHERE, IMPORT_MAP, PAGE_LINK } from './constants/site-files.constants.ts';

/** The names that the page gives to files: `@dekui/desktop-shell`. */
export function namedFiles(page: string): Map<string, string> {
    const [, source] = IMPORT_MAP.exec(page) ?? [];
    if (source === undefined) return new Map();
    const map: unknown = JSON.parse(source);
    if (typeof map !== 'object' || map === null || !('imports' in map)) return new Map();
    const { imports } = map;
    if (typeof imports !== 'object' || imports === null) return new Map();
    return new Map(Object.entries(imports).map(([name, path]) => [name, String(path)]));
}

const scriptsIn = (site: string): string[] =>
    readdirSync(site, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
        .map((entry) => join(entry.parentPath, entry.name));

/** `<the file that asks>: <what it asks for>`, for each file that the site at `site` does not hold. */
export function missingFiles(site: string): string[] {
    const page = readFileSync(join(site, 'index.html'), 'utf8');
    const named = namedFiles(page);
    const asked = [
        ...[...page.matchAll(PAGE_LINK)].map(([, path = '']) => path),
        ...named.values(),
    ].filter((path) => !ELSEWHERE.test(path));
    const missing = asked
        .filter((path) => !existsSync(join(site, path)))
        .map((path) => `index.html: ${path}`);
    for (const script of scriptsIn(site)) {
        for (const { from } of importsOf(script)) {
            const isFound = from.startsWith('.')
                ? existsSync(join(dirname(script), from))
                : named.has(from);
            if (!isFound) missing.push(`${relative(site, script)}: ${from}`);
        }
    }
    return missing;
}
