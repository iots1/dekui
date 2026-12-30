// Static dev server: Node built-ins, plus TypeScript to turn .ts into what a browser runs.
// Pages served here reload themselves when a file changes; index.html on disk is untouched.
// Runs in the folder of an application. `node serve.command.ts <folder>` serves another folder of it
// as it is, such as the built site.
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { compile } from './compile.util.ts';
import { CLIENT_SCRIPT, createLiveReload } from './live-reload.service.ts';
import { SECURITY_HEADERS, withPolicy } from './security.util.ts';

const PROJECT = join(process.cwd(), sep);
/** /packages/… is the workspace's own folder here; the built site holds a copy. */
const WORKSPACE = fileURLToPath(new URL('../../../..', import.meta.url));
const folder = process.argv[2];
const isDev = folder === undefined;
const ROOT = isDev ? PROJECT : join(resolve(PROJECT, folder), sep);
const PORT = Number(process.env['PORT'] ?? 5180);
const SCRIPT = 'text/javascript; charset=utf-8';
const TYPES: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': SCRIPT,
    '.ts': SCRIPT,
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json',
};

const liveReload = isDev ? createLiveReload(ROOT) : null;
const INDEX = join(ROOT, 'index.html');

/** The file a URL stands for. Throws when there is none, or it is not to be served. */
function fileFor(url: string): string {
    const { pathname } = new URL(url, 'http://localhost');
    const base = isDev && pathname.startsWith('/packages/') ? WORKSPACE : ROOT;
    const file = normalize(join(base, decodeURIComponent(pathname)));
    const isHidden = file
        .slice(base.length)
        .split(sep)
        .some((part) => part.startsWith('.'));
    if (!file.startsWith(base) || isHidden) throw new Error('forbidden');
    if (!statSync(file).isDirectory()) return file;
    const index = join(file, 'index.html');
    statSync(index);
    return index;
}

function serve(req: IncomingMessage, res: ServerResponse): void {
    if (liveReload !== null && req.url === '/__live') {
        liveReload.connect(req, res);
        return;
    }
    const headers = { 'Cache-Control': 'no-store', ...SECURITY_HEADERS };
    if (req.url === '/__live.js') {
        res.writeHead(200, { ...headers, 'Content-Type': SCRIPT });
        res.end(CLIENT_SCRIPT);
        return;
    }
    let file: string;
    try {
        file = fileFor(req.url ?? '/');
    } catch {
        res.writeHead(404).end('Not found');
        return;
    }
    const type = TYPES[extname(file)] ?? 'application/octet-stream';
    if (isDev && extname(file) === '.ts') {
        const code = compile(file);
        res.writeHead(200, { ...headers, 'Content-Type': type }).end(code);
        return;
    }
    res.writeHead(200, { ...headers, 'Content-Type': type });
    if (isDev && file === INDEX) {
        const page = withPolicy(readFileSync(file, 'utf8'));
        res.end(page.replace('</body>', '    <script src="/__live.js"></script>\n</body>'));
        return;
    }
    createReadStream(file).pipe(res);
}

createServer(serve).listen(PORT, '127.0.0.1', () => {
    console.log(`dekui → http://localhost:${PORT}`);
});
