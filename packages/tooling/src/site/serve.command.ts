// Static dev server: Node built-ins, plus TypeScript to turn .ts into what a browser runs.
// Pages served here reload themselves when a file changes; index.html on disk is untouched.
// Runs in the folder of an application. `node serve.command.ts <folder>` serves another folder of it
// as it is, such as the built site.
import { createReadStream, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { compile } from './compile.util.ts';
import { CONTENT_TYPES, SCRIPT_CONTENT_TYPE } from './constants/content-types.constants.ts';
import { SECURITY_HEADERS } from './constants/security.constants.ts';
import { PORT_ATTEMPTS } from './constants/serve.constants.ts';
import { isTaken, listenOn } from './listen.util.ts';
import { clientScript, createLiveReload } from './live-reload.service.ts';
import { isLocalHost } from './local-host.util.ts';
import { withPolicy } from './security.util.ts';
import { fileFor } from './served-file.util.ts';

const project = join(process.cwd(), sep);
/** /packages/… is the workspace's own folder here; the built site holds a copy. */
const workspacePackages = fileURLToPath(new URL('../../..', import.meta.url));
const folder = process.argv[2];
const isDev = folder === undefined;
const root = isDev ? project : join(resolve(project, folder), sep);
const packages = isDev ? workspacePackages : null;
const asked = process.env['PORT'];
const port = Number(asked ?? 5180);

const liveReload = isDev ? createLiveReload(root) : null;
const indexFile = join(root, 'index.html');

/** One request that fails must not stop the server. */
function fail(res: ServerResponse, error: unknown): void {
    console.error(error);
    if (res.headersSent) {
        res.destroy();
        return;
    }
    res.writeHead(500, { 'Cache-Control': 'no-store', ...SECURITY_HEADERS }).end('Server error');
}

function serve(req: IncomingMessage, res: ServerResponse): void {
    if (!isLocalHost(req.headers.host)) {
        res.writeHead(403).end('Forbidden');
        return;
    }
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
        file = fileFor(req.url ?? '/', root, packages);
    } catch {
        res.writeHead(404).end('Not found');
        return;
    }
    const type = CONTENT_TYPES[extname(file)] ?? 'application/octet-stream';
    try {
        if (isDev && extname(file) === '.ts') {
            const code = compile(file);
            res.writeHead(200, { ...headers, 'Content-Type': type }).end(code);
            return;
        }
        if (isDev && file === indexFile) {
            const page = withPolicy(readFileSync(file, 'utf8'));
            res.writeHead(200, { ...headers, 'Content-Type': type });
            res.end(page.replace('</body>', '    <script src="/__live.js"></script>\n</body>'));
            return;
        }
    } catch (error) {
        fail(res, error);
        return;
    }
    // The headers wait for the file to open: until then the answer can still be a 500.
    const stream = createReadStream(file);
    stream.on('error', (error) => fail(res, error));
    stream.on('open', () => {
        res.writeHead(200, { ...headers, 'Content-Type': type });
        stream.pipe(res);
    });
}

// A second application under `pnpm dev` moves on. A port that was asked for is not traded for another.
const attempts = isDev && asked === undefined ? PORT_ATTEMPTS : 1;
try {
    const taken = await listenOn(createServer(serve), port, attempts);
    console.log(`dekui → http://localhost:${taken}`);
} catch (error) {
    if (!isTaken(error)) throw error;
    console.error(`Port ${port} is already in use. Stop what uses it, or set PORT to a free one.`);
    process.exit(1);
}
