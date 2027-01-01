/**
 * Writes the developer guideline, with the files it refers to, into the folder that is given, and
 * the fonts it is shown in where its paths lead from there.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { GUIDELINE_PAGE } from './constants/guideline.constants.ts';
import { fontsNamedIn, withFiles } from './guideline.util.ts';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const read = (path: string): string => readFileSync(join(root, path), 'utf8');
// The example application may have been deleted, as README says.
const readIfThere = (path: string): string | null =>
    existsSync(join(root, path)) ? read(path) : null;

const [folder] = process.argv.slice(2);
if (folder === undefined) throw new Error('Say which folder to write to.');
const page = read(GUIDELINE_PAGE);
mkdirSync(folder, { recursive: true });
writeFileSync(join(folder, 'developer-guideline.html'), withFiles(page, readIfThere));
const fonts = fontsNamedIn(page);
// Their licence goes where they go.
const licences = [...new Set(fonts.map((font) => join(dirname(font), 'LICENSE')))];
for (const file of [...fonts, ...licences]) {
    mkdirSync(dirname(join(folder, file)), { recursive: true });
    copyFileSync(join(root, dirname(GUIDELINE_PAGE), file), join(folder, file));
}
