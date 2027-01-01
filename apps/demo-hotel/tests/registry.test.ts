import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiClient, buildServices } from '@dekui/desktop-shell';

import { CalendarViewsOperationsService } from '../src/operations/calendar-views/infrastructure/calendar-views-operations.service.ts';
import { modules } from '../src/registry.config.ts';

const api = new ApiClient({
    baseUrl: '/api',
    fetch: (): Promise<never> => Promise.reject(new Error()),
});
const routes = modules.flatMap((module) => module.routes ?? []).map(({ name }) => name);

test('every facade stands after what it takes, and no two modules name a service alike', () => {
    assert.doesNotThrow(() => buildServices(modules, { api }));
});

test('the application provides what its contexts say they need', () => {
    const provided = Object.keys(buildServices(modules, { api }));
    for (const name of ['roomDesk', 'guestStays', 'calendarViews']) {
        assert.ok(provided.includes(name), name);
    }
});

test('a facade works with the services the application holds, not with copies', async (t) => {
    const services = buildServices(modules, { api });
    const nothing = (): Promise<never[]> => Promise.resolve([]);
    const asked = [
        t.mock.method(services.rooms, 'findAll', nothing),
        t.mock.method(services.reservations, 'findInHouse', nothing),
        t.mock.method(services.reservations, 'findDue', nothing),
        t.mock.method(services.reservations, 'findOfGuest', nothing),
        t.mock.method(services.guests, 'findNamesByIds', nothing),
    ];

    await services.roomDesk.findPlan('2027-03-10');
    await services.guestStays.hasAny('g1');

    assert.deepEqual(
        asked.map((method) => method.mock.callCount()),
        [1, 1, 1, 1, 1],
    );
});

test('no two modules give a route the same name', () => {
    assert.equal(new Set(routes).size, routes.length, routes.join(', '));
});

test('the room calendar leads to a page the application has', () => {
    const { route } = new CalendarViewsOperationsService().linkTo('week');
    assert.ok(routes.includes(route), route);
});
