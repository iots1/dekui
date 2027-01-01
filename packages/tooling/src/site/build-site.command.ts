// dist/site: the application of the current folder as plain files any web server can publish, with
// .ts compiled to .js.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { UNNAMED_FOLDER } from './constants/content-folder.constants.ts';
import { folderNameOf, withFolder } from './content-folder.util.ts';
import { loadedWith, withPreloads } from './preloads.util.ts';
import { withPolicy } from './security.util.ts';
import { missingFiles } from './site-files.util.ts';

const app = process.cwd();
const workspace = fileURLToPath(new URL('../../../..', import.meta.url));
const site = join(app, 'dist/site');
const unnamed = join(site, UNNAMED_FOLDER);
const tsc = fileURLToPath(import.meta.resolve('typescript/bin/tsc'));

async function publish(path: string, from: string, to: string): Promise<void> {
    await mkdir(dirname(join(to, path)), { recursive: true });
    await cp(join(from, path), join(to, path), { recursive: true });
}

await rm(site, { recursive: true, force: true });
// The scripts and styles go into a folder that gets its name once it is full: content-folder.util.ts.
execFileSync(process.execPath, [tsc, '-p', join(app, 'tsconfig.build.json'), '--outDir', unnamed], {
    stdio: 'inherit',
});
if (existsSync(join(app, 'dist/app.css'))) await publish('dist/app.css', app, unnamed);
// Under the path the dev server gives them, so index.html names them alike in both.
for (const path of [
    'desktop-shell/dist',
    'ui-framework/assets',
    'ui-framework/themes',
    'ui-framework/dist',
]) {
    await publish(`packages/${path}`, workspace, unnamed);
}
const folder = folderNameOf(unnamed);
await rename(unnamed, join(site, folder));

// What is asked for by an address of its own stays beside the page: its icon, and the rows the mock
// starts with.
const beside = ['assets', 'data', 'manifest.webmanifest'];
for (const path of beside.filter((name) => existsSync(join(app, name)))) {
    await publish(path, app, site);
}

const page = await readFile(join(app, 'index.html'), 'utf8');
const built = withFolder(page.replace('src/main.entry.ts', 'src/main.entry.js'), folder, (file) =>
    existsSync(join(site, folder, file)),
);
// Named in the page, so that a browser asks for all of them at once.
const preloaded = withPreloads(built, loadedWith(site, built));
await writeFile(join(site, 'index.html'), withPolicy(preloaded));

const missing = missingFiles(site);
if (missing.length > 0) {
    console.error(`dist/site lacks files that it loads:\n  ${missing.join('\n  ')}`);
    process.exit(1);
}
