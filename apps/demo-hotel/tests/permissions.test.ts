/**
 * The demo sessions against what the modules declare, so that a new permission or a typo shows here.
 * It needs every context. What it checks is only what the screen offers: a server decides for real.
 */
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { ApiClient, isAllowed, type IUser } from '@dekui/desktop-shell';
import { createMockFetch } from '@dekui/desktop-shell/mock';

import { CONTRACTS_PERMISSIONS } from '../src/modules/appointment-bc/contracts/domain/constants/permissions.constants.ts';
import { CONTRACTS_ROUTES } from '../src/modules/appointment-bc/contracts/domain/constants/routes.constants.ts';
import { offeredStayActions } from '../src/modules/appointment-bc/reservations/presenter/offered-stay-actions.util.ts';
import { mockResources as authBc } from '../src/modules/auth-bc/mock/index.ts';
import type { ISession } from '../src/modules/auth-bc/session/domain/models/session.model.ts';
import { userOf } from '../src/modules/auth-bc/session/domain/usecases/demo-session.usecase.ts';
import { SessionRepository } from '../src/modules/auth-bc/session/infrastructure/repositories/session.repository.ts';
import { CALENDAR_ROUTES } from '../src/modules/calendar-bc/calendar/domain/constants/routes.constants.ts';
import { ROOMS_ROUTES } from '../src/modules/property-bc/rooms/domain/constants/routes.constants.ts';
import { modules } from '../src/registry.config.ts';

const MODULES = new URL('../src/modules/', import.meta.url);

const routes = modules.flatMap((appModule) => appModule.routes ?? []);

/** Every permission any module declares, read from the files so that a new module is not missed. */
async function declaredPermissions(): Promise<string[]> {
    const paths = await readdir(MODULES, { recursive: true });
    const files = paths.filter(
        (path) =>
            !path.includes('node_modules') &&
            path.endsWith('domain/constants/permissions.constants.ts'),
    );
    const found = new Set<string>();
    for (const file of files) {
        const exported: unknown = await import(new URL(file, MODULES).href);
        assert.ok(typeof exported === 'object' && exported !== null);
        const tables: unknown[] = Object.values(exported);
        for (const table of tables) {
            assert.ok(typeof table === 'object' && table !== null, file);
            const permissions: unknown[] = Object.values(table);
            for (const permission of permissions) {
                assert.ok(typeof permission === 'string', file);
                found.add(permission);
            }
        }
    }
    return [...found];
}

/** The rows as the mock answers them, through the repository and its guard. */
function demoSessions(): Promise<ISession[]> {
    const stored = new Map<string, string>();
    const resources = authBc.map((resource) => ({
        ...resource,
        seed: async (): Promise<unknown> =>
            JSON.parse(await readFile(new URL('../data/sessions.json', import.meta.url), 'utf8')),
    }));
    const fetch = createMockFetch({
        resources,
        storage: {
            getItem: (key) => stored.get(key) ?? null,
            setItem: (key, value): void => {
                stored.set(key, value);
            },
        },
        prefix: '',
        basePath: '/api',
    });
    const api = new ApiClient({ baseUrl: '/api', fetch });
    return new SessionRepository({ api }).findAll();
}

async function sessionOf(role: string): Promise<ISession> {
    const session = (await demoSessions()).find(({ roles }) => roles.includes(role));
    assert.ok(session !== undefined, role);
    return session;
}

const userWith = async (role: string): Promise<IUser> => userOf(await sessionOf(role));

const heldBy = ({ permissions, conditional_permissions }: ISession): string[] => [
    ...permissions,
    ...conditional_permissions,
];

test('there is one demo session for each role', async () => {
    assert.deepEqual(
        (await demoSessions()).map(({ roles }) => roles),
        [['FRONT_DESK'], ['HOUSEKEEPER'], ['MANAGER'], ['ADMIN']],
    );
});

test('the administrator holds every permission that a module declares', async () => {
    const admin = await sessionOf('ADMIN');
    const missing = (await declaredPermissions()).filter(
        (permission) => !admin.permissions.includes(permission),
    );
    assert.deepEqual(missing, []);
});

test('no session names a permission that no module declares', async () => {
    const declared = await declaredPermissions();
    for (const session of await demoSessions()) {
        const unknown = heldBy(session).filter((permission) => !declared.includes(permission));
        assert.deepEqual(unknown, [], session.username);
    }
});

test('every route names a permission that its module declares', async () => {
    const declared = await declaredPermissions();
    for (const { name, permission } of routes) {
        assert.ok(permission !== undefined && declared.includes(permission), name);
    }
});

test('each role opens its own pages', async () => {
    const all = routes.map(({ name }) => name).sort();
    const opened = async (role: string): Promise<string[]> => {
        const user = await userWith(role);
        return routes
            .filter(({ permission }) => isAllowed(user, permission))
            .map(({ name }) => name)
            .sort();
    };
    assert.deepEqual(await opened('FRONT_DESK'), all);
    assert.deepEqual(await opened('MANAGER'), all);
    assert.deepEqual(await opened('ADMIN'), all);
    assert.deepEqual(
        await opened('HOUSEKEEPER'),
        [ROOMS_ROUTES.plan, CALENDAR_ROUTES.main, CALENDAR_ROUTES.day].sort(),
    );
    assert.ok(all.includes(CONTRACTS_ROUTES.document));
});

test('the front desk reads a scan only under a condition, and signs nothing', async () => {
    const frontDesk = await sessionOf('FRONT_DESK');
    assert.deepEqual(frontDesk.conditional_permissions, [CONTRACTS_PERMISSIONS.readFile]);
    assert.ok(isAllowed(userOf(frontDesk), CONTRACTS_PERMISSIONS.readFile));
    const contractWork = [
        CONTRACTS_PERMISSIONS.create,
        CONTRACTS_PERMISSIONS.sign,
        CONTRACTS_PERMISSIONS.end,
        CONTRACTS_PERMISSIONS.attachFile,
    ];
    for (const permission of contractWork) {
        assert.equal(isAllowed(userOf(frontDesk), permission), false, permission);
    }
});

test('the manager holds what the front desk holds, outright', async () => {
    const manager = await sessionOf('MANAGER');
    const missing = heldBy(await sessionOf('FRONT_DESK')).filter(
        (permission) => !manager.permissions.includes(permission),
    );
    assert.deepEqual(missing, []);
    assert.deepEqual(manager.conditional_permissions, []);
});

test('which actions on a stay each role is offered', async () => {
    const offered = async (role: string): Promise<string[]> => {
        const user = await userWith(role);
        return offeredStayActions('BOOKED', (permission) => isAllowed(user, permission));
    };
    const everything = ['check-in', 'move', 'change-departure', 'cancel'];
    assert.deepEqual(await offered('FRONT_DESK'), everything);
    assert.deepEqual(await offered('MANAGER'), everything);
    assert.deepEqual(await offered('ADMIN'), everything);
    assert.deepEqual(await offered('HOUSEKEEPER'), []);
});
