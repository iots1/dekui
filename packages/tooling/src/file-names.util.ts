/** Every TypeScript file is named kebab-case.type.ts, so the name says what is in it. */
import { basename } from 'node:path';

import { FILE_NAME, FILE_TYPES } from './constants/file-names.constants.ts';
import { ownFiles } from './own-files.util.ts';

export const isFileName = (name: string): boolean => name === 'index.ts' || FILE_NAME.test(name);

/** The .ts files under `folders` of `root` that are not named by the rule. */
export function badFileNames(
    root: string,
    folders: readonly string[],
    nested?: string[],
): string[] {
    return ownFiles(root, folders, nested)
        .filter((file) => !isFileName(basename(file)))
        .map((path) => `${path}: name it kebab-case.<${FILE_TYPES.join('|')}>.ts`);
}
