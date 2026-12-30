// Rebuilds what an application loads from this package: the stylesheet and the theme code.
import { spawn } from 'node:child_process';

const WATCHERS = [
    ['sass', '--watch', '--no-source-map', 'styles/index.scss:dist/framework.css'],
    ['tsc', '-p', 'tsconfig.build.json', '--watch', '--preserveWatchOutput'],
];

// `pnpm dev` puts node_modules/.bin on PATH; Windows needs a shell to run the .cmd shim.
const running = WATCHERS.map(([command = '', ...args]) =>
    spawn(command, args, { stdio: 'inherit', shell: process.platform === 'win32' }),
);
process.on('exit', () => {
    for (const watcher of running) watcher.kill();
});
process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));
