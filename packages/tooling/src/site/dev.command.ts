// Runs the SCSS watcher, the static server and the checks together, for the application in the
// folder it is started in.
import { spawn } from 'node:child_process';
import { existsSync, watch } from 'node:fs';
import { join } from 'node:path';

import { check } from '../check.command.ts';
import { workspaceOf } from '../own-files.util.ts';
import { CHECK_SETTLE_MS, CHECKED_FOLDERS } from './constants/dev.constants.ts';

// `pnpm dev` puts node_modules/.bin on PATH; Windows needs a shell to run the .cmd shim.
const sass = spawn(
    'sass',
    ['--watch', '--no-source-map', '--pkg-importer=node', 'styles/index.scss:dist/app.css'],
    { stdio: 'inherit', shell: process.platform === 'win32' },
);
process.on('exit', () => sass.kill());
process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));

await import('./serve.command.ts');

const app = process.cwd();
let running = new AbortController();
let timer: ReturnType<typeof setTimeout> | undefined;
/** The workspaces with a file saved since the last run. Before the first save, the application's own. */
const changed = new Set<string>([app]);

/**
 * The browser runs code with its types cut out, so a mistake only shows here. Only the workspace that was
 * saved is linted, and the types of the whole application with it: `pnpm check` is for all the rest.
 */
function checkSoon(): void {
    clearTimeout(timer);
    timer = setTimeout(() => {
        // Saved again: what the last run says is out of date.
        running.abort();
        running = new AbortController();
        const { signal } = running;
        const roots = [...changed];
        changed.clear();
        void Promise.all(
            roots.map((root, index) =>
                check({
                    signal,
                    root,
                    ...(index === 0 && !roots.includes(app) ? { alsoTypesOf: app } : {}),
                }),
            ),
        ).then(() => {
            // Stopped for a newer save: these are still to be checked.
            if (signal.aborted) for (const root of roots) changed.add(root);
        });
    }, CHECK_SETTLE_MS);
}

for (const folder of CHECKED_FOLDERS) {
    const path = join(app, folder);
    if (!existsSync(path)) continue;
    watch(path, { recursive: true }, (_, name) => {
        if (name?.endsWith('.ts') !== true) return;
        changed.add(workspaceOf(join(path, name), app));
        checkSoon();
    });
}
checkSoon();
