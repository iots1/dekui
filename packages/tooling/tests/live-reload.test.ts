/** The dev server swaps stylesheets in place and reloads the page for everything else. */
import assert from 'node:assert/strict';
import fs, { appendFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { IncomingMessage, ServerResponse } from 'node:http';
import { syncBuiltinESMExports } from 'node:module';
import { Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { Script } from 'node:vm';

import { clientScript, createLiveReload, eventFor } from '../src/site/live-reload.service.ts';

test('only built stylesheets are swapped without a reload', () => {
    const built = [
        join('..', '..', 'packages', 'ui-framework', 'dist', 'framework.css'),
        join('dist', 'app.css'),
    ];
    assert.equal(eventFor(built), 'css');
    assert.equal(eventFor([join('src', 'main.ts')]), 'reload');
    assert.equal(eventFor([...built, join('themes', 'dark-theme.json')]), 'reload');
});

test('the browser script is valid JavaScript on its own', () => {
    assert.doesNotThrow(() => new Script(clientScript));
});

test('a save in mock/ reloads the page, as the dev server compiles what stands there', async (t) => {
    // The watchers have no other way out, and would keep this process running.
    const watched = t.mock.method(fs, 'watch');
    syncBuiltinESMExports();
    const root = mkdtempSync(join(tmpdir(), 'dekui-reload-'));
    mkdirSync(join(root, 'mock'));
    appendFileSync(join(root, 'mock', 'index.ts'), '');
    t.after(() => {
        for (const { result } of watched.mock.calls) result?.close();
        watched.mock.restore();
        syncBuiltinESMExports();
        rmSync(root, { recursive: true, force: true });
    });
    const live = createLiveReload(root);
    const request = new IncomingMessage(new Socket());
    const response = new ServerResponse(request);
    const written = t.mock.method(response, 'write');
    live.connect(request, response);
    const reloads = (): number =>
        written.mock.calls.filter(({ arguments: [sent] }) => String(sent).includes('event: reload'))
            .length;
    // The system may still report the folders that were made just before the watchers started.
    await sleep(500);
    const before = reloads();
    // A watcher may miss what is saved in the moment it starts, so it is saved more than once.
    for (let save = 0; save < 20 && reloads() === before; save += 1) {
        appendFileSync(join(root, 'mock', 'index.ts'), '\n');
        await sleep(250);
    }
    assert.ok(reloads() > before, 'no reload after a save in mock/');
});
