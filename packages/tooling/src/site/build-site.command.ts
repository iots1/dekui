// dist/site: the application of the current folder as plain files any web server can publish, with
// .ts compiled to .js.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { withPolicy } from './security.util.ts';
import { missingFiles } from './site-files.util.ts';

const app = process.cwd();
const workspace = fileURLToPath(new URL('../../../..', import.meta.url));
const site = join(app, 'dist/site');
const tsc = fileURLToPath(import.meta.resolve('typescript/bin/tsc'));

async function publish(path: string, from = app): Promise<void> {
    await mkdir(dirname(join(site, path)), { recursive: true });
    await cp(join(from, path), join(site, path), { recursive: true });
}

await rm(site, { recursive: true, force: true });
execFileSync(process.execPath, [tsc, '-p', join(app, 'tsconfig.build.json')], {
    stdio: 'inherit',
});
const own = ['assets', 'data', 'manifest.webmanifest', 'dist/app.css'];
for (const path of own.filter((name) => existsSync(join(app, name)))) await publish(path);
// At the address the dev server gives them, so index.html is the same in both.
for (const path of [
    'desktop-shell/dist',
    'ui-framework/assets',
    'ui-framework/themes',
    'ui-framework/dist',
]) {
    await publish(`packages/${path}`, workspace);
}

const page = await readFile(join(app, 'index.html'), 'utf8');
await writeFile(
    join(site, 'index.html'),
    withPolicy(page.replace('src/main.entry.ts', 'src/main.entry.js')),
);

const missing = missingFiles(site);
if (missing.length > 0) {
    console.error(`dist/site lacks files that it loads:\n  ${missing.join('\n  ')}`);
    process.exit(1);
}
