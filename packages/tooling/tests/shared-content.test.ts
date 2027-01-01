import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';

import { layerViolations } from '../src/architecture.service.ts';
import { sharedFiles } from '../src/generate/shared-templates.util.ts';
import { sharedContentProblems } from '../src/shared-content.util.ts';

const root = await mkdtemp(join(tmpdir(), 'shared-content-'));
after(() => rm(root, { recursive: true, force: true }));

const MODULES = ['guests', 'rooms', 'room-types'];

async function write(path: string, code: string): Promise<string> {
    const file = join(root, path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, code);
    return file;
}

async function found(name: string, code: string): Promise<string> {
    return sharedContentProblems(await write(name, code), MODULES).join('\n');
}

test('code that asks the server is reported, a type of it included', async () => {
    const service = `import type { ApiClient } from '@dekui/desktop-shell';
export const load = (api: ApiClient): Promise<unknown> => api.get('/invoices');`;
    assert.match(await found('load.util.ts', service), /\(ApiClient\)[^]*path .*'\/invoices'/);
    assert.match(await found('raw.util.ts', "void fetch('x');"), /asks the server \(fetch\)/);
});

test('a record or a stored status is reported, whatever it is called', async () => {
    const draft = 'export interface IDraft { full_name: string }';
    assert.match(await found('draft.interface.ts', draft), /reads a record \(full_name\)/);
    const state = "export type State = 'DUE' | 'CHECKED_IN';";
    assert.match(await found('state.type.ts', state), /'DUE'[^]*'CHECKED_IN'/);
});

test('what is named for a module is reported, for one record too', async () => {
    assert.match(await found('guest-name.util.ts', ''), /named for the module "guests"/);
    assert.match(await found('a.util.ts', 'export const toRoomLabel = 1;'), /module "rooms"/);
    assert.match(await found('b.type.ts', 'export type RoomTypeCode = 1;'), /RoomTypeCode/);
    // Only whole words: a bathroom is no room.
    assert.equal(await found('c.util.ts', 'export const toBathroomLabel = 1;'), '');
});

test('what every page needs is not reported', async () => {
    const page = `export const KEYS = { help: 'F1', day: 'D', add: 'Alt+A' };
export const labelled = (el: Element): string | null => el.getAttribute('aria-controls');`;
    assert.equal(await found('page.util.ts', page), '');
    assert.equal(await found('shared.text.ts', "export const T = { Guest: 'x', VIP: 'VIP' };"), '');
    for (const [path, code] of Object.entries(sharedFiles)) {
        assert.equal(await found(`generated/${path}`, code), '', path);
    }
});

test('the check of an application reports it, and shared/ has no infrastructure/', async () => {
    await write('src/modules/guest-bc/guests/guests.module.ts', '');
    await write('src/shared/domain/guest.model.ts', '');
    await write('src/shared/infrastructure/list.service.ts', '');
    const problems = layerViolations(root).join('\n');
    assert.match(
        problems,
        /src\/shared\/domain\/guest\.model\.ts is named for the module "guests"/,
    );
    assert.match(
        problems,
        /shared\/infrastructure\/list\.service\.ts: shared\/ has no infrastructure\//,
    );
});
