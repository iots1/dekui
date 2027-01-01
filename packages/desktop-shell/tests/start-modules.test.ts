/** The start of the modules: one that fails stays closed, and the others go on. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IAppModule } from '../src/core/interfaces/app-module.interface.ts';
import type { ICommand } from '../src/core/interfaces/command.interface.ts';
import type { ILauncherEntry } from '../src/core/interfaces/launcher-entry.interface.ts';
import type { IRoute } from '../src/core/interfaces/route.interface.ts';
import { closedCommands, startModules, titleOf } from '../src/shell/start-modules.util.ts';

const launcher: ILauncherEntry[] = [
    { icon: 'tag', mark: 'Ra', title: 'Room rates', detail: 'Prices', command: 'rates.open' },
    { icon: 'tag', mark: 'So', title: 'Not in use yet', detail: 'Later' },
];
const routes: IRoute[] = [
    {
        name: 'rates.list',
        path: 'rates',
        title: 'Rates',
        create: (): never => {
            throw new Error('not opened here');
        },
    },
];
const rates: IAppModule = {
    id: 'rates',
    routes,
    launcher,
};
const guests: IAppModule = { id: 'guests' };
const rooms: IAppModule = { id: 'rooms' };

test('a module that fails to start is named with its reason, and the others have started', async () => {
    const failure = new Error('no rates');
    const started: string[] = [];
    const failures = await startModules([guests, rates, rooms], async ({ id }) => {
        await Promise.resolve();
        if (id === 'rates') throw failure;
        started.push(id);
    });
    assert.deepEqual(failures, [{ appModule: rates, error: failure }]);
    assert.deepEqual(started, ['guests', 'rooms']);
});

test('a module that throws before it has a promise does not stop the others either', async () => {
    const failure = new Error('no clock');
    const started: string[] = [];
    const failures = await startModules([rates, guests], ({ id }) => {
        if (id === 'rates') throw failure;
        started.push(id);
        return Promise.resolve();
    });
    assert.deepEqual(failures, [{ appModule: rates, error: failure }]);
    assert.deepEqual(started, ['guests']);
});

test('a module with nothing to start has started', async () => {
    assert.deepEqual(await startModules([guests], () => undefined), []);
});

test('the modules start together: a slow one does not hold up the next', async () => {
    const asked: string[] = [];
    let answer = (): void => undefined;
    const starting = startModules([guests, rooms], ({ id }) => {
        asked.push(id);
        if (id === 'rooms') return Promise.resolve();
        return new Promise((resolve) => {
            answer = resolve;
        });
    });
    assert.deepEqual(asked, ['guests', 'rooms']);
    answer();
    assert.deepEqual(await starting, []);
});

const calls: string[] = [];
const openRates: ICommand = {
    id: 'rates.open',
    title: 'Room rates',
    permission: 'page:view_rates',
    keys: ['Alt+R'],
    run: () => calls.push('opened'),
};
const tell = (): void => {
    calls.push('told');
};

test('a command of a module that did not start says so, and keeps its permission and keys', () => {
    calls.length = 0;
    const [command, ...others] = closedCommands(launcher, () => [openRates], tell);
    assert.deepEqual(others, []);
    assert.deepEqual({ ...command, run: null }, { ...openRates, run: null });
    void command?.run();
    assert.deepEqual(calls, ['told']);
});

test('commands that cannot be made without the start leave the program, which says so', () => {
    calls.length = 0;
    const make = (): never => {
        throw new Error('no rates');
    };
    const [command, ...others] = closedCommands(launcher, make, tell);
    assert.deepEqual(others, []);
    assert.equal(command?.id, 'rates.open');
    void command.run();
    assert.deepEqual(calls, ['told']);
});

test('a module is called what its program is called, then its page, then its id', () => {
    assert.equal(titleOf(rates), 'Room rates');
    assert.equal(titleOf({ id: 'rates', routes }), 'Rates');
    assert.equal(titleOf(guests), 'guests');
});
