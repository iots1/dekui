// Dev only: tells open pages that a file changed, over Server-Sent Events.
import { existsSync, mkdirSync, watch } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join, sep } from 'node:path';

const PACKAGES = '../../packages';
const FOLDERS = [
    'src',
    'assets',
    'data',
    'dist',
    `${PACKAGES}/desktop-shell/dist`,
    `${PACKAGES}/ui-framework/dist`,
    `${PACKAGES}/ui-framework/themes`,
];
const ROOT_FILES = ['index.html', 'manifest.webmanifest'];
const SETTLE_MS = 100;

export interface LiveReload {
    /** Keeps the response open, to tell that page about changes. */
    connect: (req: IncomingMessage, res: ServerResponse) => void;
}

/** Stylesheets can be swapped in place; anything else needs the page loaded again. */
export const eventFor = (files: string[]): 'css' | 'reload' =>
    files.every((file) => file.split(sep).at(-2) === 'dist' && file.endsWith('.css'))
        ? 'css'
        : 'reload';

/** Runs in the browser, so it reaches its globals through globalThis. */
function client(): void {
    const { EventSource, document, location } = globalThis;
    const events = new EventSource('/__live');
    events.addEventListener('reload', () => {
        location.reload();
    });
    events.addEventListener('css', () => {
        const links = document.querySelectorAll<HTMLLinkElement>(
            'link[rel="stylesheet"]:not([data-stale])',
        );
        for (const link of links) {
            const url = new URL(link.href);
            url.searchParams.set('v', String(Date.now()));
            // The DOM types say Node, but a copy of a link is a link.
            const next = link.cloneNode() as HTMLLinkElement;
            next.href = url.href;
            // The old sheet stays until the new one is in, so nothing flashes unstyled.
            next.onload = (): void => {
                link.remove();
            };
            link.dataset.stale = 'true';
            link.after(next);
        }
    });
}

export const CLIENT_SCRIPT: string = `(${client.toString()})();`;

export function createLiveReload(root: string): LiveReload {
    const pages = new Set<ServerResponse>();
    const changed = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | undefined;

    function announce(): void {
        const event = eventFor([...changed]);
        changed.clear();
        for (const res of pages) res.write(`event: ${event}\ndata: {}\n\n`);
    }

    function note(name: string, folder = ''): void {
        // Editors write hidden swap and backup files next to the real one.
        if (name.split(sep).some((part) => part.startsWith('.')) || name.endsWith('~')) return;
        changed.add(join(folder, name));
        clearTimeout(timer);
        timer = setTimeout(announce, SETTLE_MS);
    }

    // Sass may not have written dist yet.
    mkdirSync(join(root, 'dist'), { recursive: true });
    for (const folder of FOLDERS.filter((name) => existsSync(join(root, name)))) {
        watch(join(root, folder), { recursive: true }, (_, name) => {
            if (name !== null) note(name, folder);
        });
    }
    watch(root, (_, name) => {
        if (name !== null && ROOT_FILES.includes(name)) note(name);
    });

    return {
        connect(req, res): void {
            res.writeHead(200, {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-store',
            });
            res.write(':\n\n');
            pages.add(res);
            req.on('close', () => pages.delete(res));
        },
    };
}
