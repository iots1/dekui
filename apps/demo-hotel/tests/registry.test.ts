import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiClient } from '@dekui/desktop-shell';

import { CalendarViewsOperationsService } from '../src/operations/calendar-views/api/calendar-views-operations.service.ts';
import { modules } from '../src/registry.config.ts';

const api = new ApiClient({
    baseUrl: '/api',
    fetch: (): Promise<never> => Promise.reject(new Error()),
});
const provided = modules.flatMap((m) => Object.keys(m.services?.({ api }) ?? {}));
const routes = modules.flatMap((m) => m.routes ?? []).map(({ name }) => name);

test('the application provides what its contexts say they need', () => {
    for (const name of ['roomDesk', 'guestStays', 'calendarViews']) {
        assert.ok(provided.includes(name), name);
    }
});

test('no two modules give a service or a route the same name', () => {
    assert.equal(new Set(provided).size, provided.length, provided.join(', '));
    assert.equal(new Set(routes).size, routes.length, routes.join(', '));
});

test('the room calendar leads to a page the application has', () => {
    const { route } = new CalendarViewsOperationsService().linkTo('week');
    assert.ok(routes.includes(route), route);
});
