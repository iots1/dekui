// Static dev server: Node built-ins, plus TypeScript to turn .ts into what a browser runs.
// Pages served here reload themselves when a file changes; index.html on disk is untouched.
// Runs in the folder of an application. `node serve.command.ts <folder>` serves another folder of it
// as it is, such as the built site.
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { compile } from './compile.util.ts';
import { CONTENT_TYPES, SCRIPT_CONTENT_TYPE } from './constants/content-types.constants.ts';
import { SECURITY_HEADERS } from './constants/security.constants.ts';
import { clientScript, createLiveReload } from './live-reload.service.ts';
import { withPolicy } from './security.util.ts';

const project = join(process.cwd(), sep);
/** /packages/… is the workspace's own folder here; the built site holds a copy. */
const workspace = fileURLToPath(new URL('../../../..', import.meta.url));
const folder = process.argv[2];
const isDev = folder === undefined;
const root = isDev ? project : join(resolve(project, folder), sep);
const port = Number(process.env['PORT'] ?? 5180);

const liveReload = isDev ? createLiveReload(root) : null;
const indexFile = join(root, 'index.html');

/** The file a URL stands for. Throws when there is none, or it is not to be served. */
function fileFor(url: string): string {
    const { pathname } = new URL(url, 'http://localhost');
    const base = isDev && pathname.startsWith('/packages/') ? workspace : root;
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
        res.writeHead(200, { ...headers, 'Content-Type': SCRIPT_CONTENT_TYPE });
        res.end(clientScript);
        return;
    }
    let file: string;
    try {
        file = fileFor(req.url ?? '/');
    } catch {
        res.writeHead(404).end('Not found');
        return;
    }
    const type = CONTENT_TYPES[extname(file)] ?? 'application/octet-stream';
    if (isDev && extname(file) === '.ts') {
        const code = compile(file);
        res.writeHead(200, { ...headers, 'Content-Type': type }).end(code);
        return;
    }
    res.writeHead(200, { ...headers, 'Content-Type': type });
    if (isDev && file === indexFile) {
        const page = withPolicy(readFileSync(file, 'utf8'));
        res.end(page.replace('</body>', '    <script src="/__live.js"></script>\n</body>'));
        return;
    }
    createReadStream(file).pipe(res);
}

createServer(serve).listen(port, '127.0.0.1', () => {
    console.log(`dekui → http://localhost:${port}`);
});
