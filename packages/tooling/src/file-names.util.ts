/** Every TypeScript file is named kebab-case.type.ts, so the name says what is in it. */
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

export const FILE_TYPES: readonly string[] = [
    'command',
    'component',
    'config',
    'constants',
    'entry',
    'interface',
    'mapper',
    'model',
    'module',
    'presenter',
    'service',
    'store',
    'stories',
    'test',
    'text',
    'type',
    'usecase',
    'util',
    'view',
];

const NAME = new RegExp(`^[a-z0-9]+(-[a-z0-9]+)*\\.(${FILE_TYPES.join('|')})\\.ts$`);

export const isFileName = (name: string): boolean => name === 'index.ts' || NAME.test(name);

/** The .ts files under `folders` of `root` that are not named by the rule. */
export async function badFileNames(root: string, folders: readonly string[]): Promise<string[]> {
    const found = await Promise.all(
        folders.map(async (folder) => {
            const entries = await readdir(join(root, folder), {
                recursive: true,
                withFileTypes: true,
            }).catch(() => []);
            return entries
                .filter((e) => e.isFile() && e.name.endsWith('.ts') && !isFileName(e.name))
                .map((e) => join(e.parentPath, e.name));
        }),
    );
    return found.flat().map((path) => `${path}: name it kebab-case.<${FILE_TYPES.join('|')}>.ts`);
}
