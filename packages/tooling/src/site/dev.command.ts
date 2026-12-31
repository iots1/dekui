// Runs the SCSS watcher, the static server and the checks together, for the application in the
// folder it is started in.
import { spawn } from 'node:child_process';
import { existsSync, watch } from 'node:fs';
import { join } from 'node:path';

import { check } from '../check.command.ts';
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

let running = new AbortController();
let timer: ReturnType<typeof setTimeout> | undefined;

/** The browser runs code with its types cut out, so a mistake only shows here. */
function checkSoon(): void {
    clearTimeout(timer);
    timer = setTimeout(() => {
        // Saved again: what the last run says is out of date.
        running.abort();
        running = new AbortController();
        void check({ signal: running.signal, isWhole: true });
    }, CHECK_SETTLE_MS);
}

for (const folder of CHECKED_FOLDERS) {
    const path = join(process.cwd(), folder);
    if (!existsSync(path)) continue;
    watch(path, { recursive: true }, (_, name) => {
        if (name?.endsWith('.ts') === true) checkSoon();
    });
}
checkSoon();
