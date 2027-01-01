/** Writes the developer guideline, with the files it refers to, into the folder that is given. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { GUIDELINE_PAGE } from './constants/guideline.constants.ts';
import { withFiles } from './guideline.util.ts';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const read = (path: string): string => readFileSync(join(root, path), 'utf8');
// The example application may have been deleted, as README says.
const readIfThere = (path: string): string | null =>
    existsSync(join(root, path)) ? read(path) : null;

const [folder] = process.argv.slice(2);
if (folder === undefined) throw new Error('Say which folder to write to.');
mkdirSync(folder, { recursive: true });
writeFileSync(
    join(folder, 'developer-guideline.html'),
    withFiles(read(GUIDELINE_PAGE), readIfThere),
);
