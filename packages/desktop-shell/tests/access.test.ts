/** Who is offered what: the permissions that a session carries against what a module names. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IBinding } from '../src/core/interfaces/binding.interface.ts';
import type { ICommand } from '../src/core/interfaces/command.interface.ts';
import type { ILauncherEntry } from '../src/core/interfaces/launcher-entry.interface.ts';
import type { IRoute } from '../src/core/interfaces/route.interface.ts';
import type { ISearchResult } from '../src/core/interfaces/search-result.interface.ts';
import type { IUser } from '../src/core/interfaces/user.interface.ts';
import { findBinding } from '../src/keymap/keyboard.service.ts';
import {
    isAllowed,
    isCommandRefused,
    isRouteAllowed,
    offeredBindings,
    offeredDashboards,
    offeredItems,
    offeredLauncher,
    offeredResults,
    shortcutTarget,
} from '../src/utils/access.util.ts';

const run = (): void => {};
const anyone: IUser = { id: '1', fullname: 'A' };
const clerk: IUser = {
    ...anyone,
    roles: ['FRONT_DESK'],
    permissions: ['page:view_stays', 'stay:create'],
    conditional_permissions: ['stay:check_in'],
};
const nobody: IUser = { ...anyone, permissions: [] };

const commands: ICommand[] = [
    { id: 'stays.list', title: 'Stays', permission: 'page:view_stays', run },
    { id: 'rates.list', title: 'Rates', permission: 'page:view_rates', run },
    { id: 'language', title: 'Language', run },
];
const routes = new Map<string, IRoute>(
    [
        { name: 'stays.list', path: 'stays', permission: 'page:view_stays' },
        { name: 'rates.list', path: 'rates', permission: 'page:view_rates' },
        { name: 'notes.list', path: 'notes' },
    ].map((route) => [
        route.name,
        { ...route, title: route.name, create: (): Promise<never> => Promise.reject(new Error()) },
    ]),
);

const idsOf = (items: { id: string }[]): string[] => items.map(({ id }) => id);
const titlesOf = (items: { title: string }[]): string[] => items.map(({ title }) => title);

test('without a list of permissions there is no access control', () => {
    assert.equal(isAllowed(anyone, 'rate:delete'), true);
    assert.equal(isAllowed({ ...anyone, roles: ['FRONT_DESK'] }, 'rate:delete'), true);
    assert.equal(isAllowed({ ...anyone, conditional_permissions: [] }, 'rate:delete'), true);
});

test('what names a permission is offered to who holds it, outright or under a condition', () => {
    assert.equal(isAllowed(clerk, 'stay:create'), true);
    assert.equal(isAllowed(clerk, 'stay:check_in'), true);
    assert.equal(isAllowed(clerk, 'rate:delete'), false);
    assert.equal(isAllowed(nobody, 'stay:create'), false);
    assert.equal(isAllowed(nobody), true);
});

test('under access control a page that names no permission is refused', () => {
    assert.equal(isRouteAllowed(clerk, {}), false);
    assert.equal(isRouteAllowed(nobody, {}), false);
    assert.equal(isRouteAllowed(clerk, { permission: 'page:view_stays' }), true);
    assert.equal(isRouteAllowed(clerk, { permission: 'stay:check_in' }), true);
    assert.equal(isRouteAllowed(clerk, { permission: 'page:view_rates' }), false);
});

test('without access control every page is open, one that names nothing included', () => {
    assert.equal(isRouteAllowed(anyone, {}), true);
    assert.equal(isRouteAllowed(anyone, { permission: 'page:view_rates' }), true);
});

test('a user is offered the commands they may run, and the programs that follow them', () => {
    const entries: ILauncherEntry[] = [
        { icon: 'a', mark: 'St', title: 'Stays', detail: '', command: 'stays.list' },
        { icon: 'a', mark: 'Ra', title: 'Rates', detail: '', command: 'rates.list' },
        { icon: 'a', mark: 'Fi', title: 'Finance', detail: 'Not in use yet' },
    ];
    assert.deepEqual(idsOf(offeredItems(clerk, commands)), ['stays.list', 'language']);
    assert.deepEqual(titlesOf(offeredLauncher(clerk, entries, commands)), ['Stays', 'Finance']);
    assert.deepEqual(offeredItems(anyone, commands), commands);
    assert.deepEqual(offeredLauncher(anyone, entries, commands), entries);
    assert.equal(isCommandRefused(clerk, commands, 'rates.list'), true);
    assert.equal(isCommandRefused(clerk, commands, 'stays.list'), false);
    // A command that is gone is not a matter of permission.
    assert.equal(isCommandRefused(clerk, commands, 'removed'), false);
});

test('a record follows its permission, and the page or command its shortcut leads to', () => {
    const record = (title: string, rest: Partial<ISearchResult> = {}): ISearchResult => ({
        title,
        run,
        ...rest,
    });
    const to = (route: string): NonNullable<ISearchResult['shortcut']> => ({
        key: route,
        title: route,
        mark: 'X',
        route,
    });
    const found = [
        record('plain'),
        record('held', { permission: 'stay:check_in' }),
        record('not held', { permission: 'rate:delete' }),
        record('open page', { shortcut: to('stays.list') }),
        record('closed page', { shortcut: to('rates.list') }),
        record('unnamed page', { shortcut: to('notes.list') }),
        record('refused command', {
            shortcut: { key: 'r', title: 'r', mark: 'R', command: 'rates.list' },
        }),
    ];
    const offered = ['plain', 'held', 'open page'];
    assert.deepEqual(titlesOf(offeredResults(clerk, found, routes, commands)), offered);
    assert.deepEqual(offeredResults(anyone, found, routes, commands), found);

    const [dashboard] = offeredDashboards(
        clerk,
        [{ lists: [{ id: 'due', title: 'Due', empty: '', items: found }] }],
        routes,
        commands,
    );
    assert.deepEqual(titlesOf(dashboard?.lists?.[0]?.items ?? []), offered);
});

test('a saved icon leads to what is there, to what is refused, or to nothing any more', () => {
    const target = (user: IUser, shortcut: { command?: string; route?: string }): string =>
        shortcutTarget(user, shortcut, routes, commands);

    assert.equal(target(clerk, { command: 'stays.list' }), 'OPENABLE');
    assert.equal(target(clerk, { command: 'rates.list' }), 'REFUSED');
    assert.equal(target(clerk, { route: 'stays.list' }), 'OPENABLE');
    assert.equal(target(clerk, { route: 'rates.list' }), 'REFUSED');
    assert.equal(target(clerk, { route: 'notes.list' }), 'REFUSED');
    assert.equal(target(anyone, { route: 'notes.list' }), 'OPENABLE');

    for (const user of [anyone, clerk, nobody]) {
        assert.equal(target(user, {}), 'MISSING');
        for (const name of ['removed', '', 'constructor', '__proto__', 'toString']) {
            assert.equal(target(user, { command: name }), 'MISSING', `command ${name}`);
            assert.equal(target(user, { route: name }), 'MISSING', `route ${name}`);
        }
    }
});

test('a saved icon with a command and a route follows the command', () => {
    const both = (command: string, route: string): string =>
        shortcutTarget(clerk, { command, route }, routes, commands);

    assert.equal(both('removed', 'stays.list'), 'MISSING');
    assert.equal(both('stays.list', 'removed'), 'OPENABLE');
});

test('a saved icon without what its page needs leads to nothing', () => {
    const paged = new Map<string, IRoute>([
        [
            'stays.of',
            {
                name: 'stays.of',
                path: 'guests/:guest/rooms/:room',
                title: 'Stays of a guest',
                permission: 'page:view_stays',
                create: (): Promise<never> => Promise.reject(new Error()),
            },
        ],
    ]);
    const target = (user: IUser, params?: Record<string, string>): string =>
        shortcutTarget(
            user,
            { route: 'stays.of', ...(params === undefined ? {} : { params }) },
            paged,
            commands,
        );

    assert.equal(target(clerk, { guest: 'g', room: 'r' }), 'OPENABLE');
    for (const params of [undefined, {}, { guest: 'g' }, { guest: '', room: 'r' }]) {
        assert.equal(target(clerk, params), 'MISSING', JSON.stringify(params));
    }
    // Who may not see the page is told that, whatever the icon holds.
    assert.equal(target(nobody, {}), 'REFUSED');
});

test('a refused key is not there, and the shell’s own use of it does not take over', () => {
    const page: IBinding[] = [
        { keys: ['Alt+D'], label: 'Delete', permission: 'stay:delete', run },
        { keys: ['Alt+O', 'Enter'], label: 'Rates', permission: 'rate:update', run },
        { keys: ['Alt+N', 'Enter'], label: 'Add', permission: 'stay:create', run },
    ];
    const shell: IBinding[] = [
        { keys: ['Alt+O'], label: 'Window menu', run },
        { keys: ['Mod+K', 'Alt+D'], label: 'Commands', run },
    ];
    const offered = offeredBindings(clerk, page, shell);
    assert.deepEqual(
        offered.map(({ label, keys }) => [label, keys]),
        [
            ['Add', ['Alt+N', 'Enter']],
            ['Commands', ['Mod+K']],
        ],
    );
    assert.equal(findBinding(offered, 'Alt+D'), undefined);
    assert.equal(findBinding(offered, 'Alt+O'), undefined);
    assert.equal(findBinding(offered, 'Enter')?.label, 'Add');
    assert.deepEqual(offeredBindings(anyone, page, shell), [...page, ...shell]);
});
