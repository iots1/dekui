/** The services of every module, made once and shared. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ApiClient } from '../src/api/api-client.service.ts';
import type { IAppModule } from '../src/core/interfaces/app-module.interface.ts';
import { buildServices } from '../src/shell/services.util.ts';

const api = new ApiClient({
    baseUrl: '/api',
    fetch: (): Promise<never> => Promise.reject(new Error()),
});

const rooms: IAppModule = { id: 'rooms', services: () => ({ rooms: { floor: 1 } }) };

/** Takes the service of `rooms` and gives back what it was handed. */
const desk: IAppModule = {
    id: 'desk',
    services: ({ services }) => {
        const taken: unknown = Reflect.get(services, 'rooms');
        return { desk: { taken } };
    },
};

test('a module is given the very service the application holds', () => {
    const services = buildServices([rooms, desk], { api });
    const held: unknown = Reflect.get(services, 'rooms');
    const facade: unknown = Reflect.get(services, 'desk');
    assert.ok(typeof facade === 'object' && facade !== null && 'taken' in facade);
    assert.equal(facade.taken, held);
});

test('a service asked for before it is there is refused, naming the module and the service', () => {
    assert.throws(
        () => buildServices([desk, rooms], { api }),
        /module "desk" asks for the service "rooms"/,
    );
});

test('two modules that give a service the same name are refused', () => {
    const annex: IAppModule = { id: 'annex', services: () => ({ rooms: {} }) };
    assert.throws(
        () => buildServices([rooms, annex], { api }),
        /"rooms" and "annex" both provide the service "rooms"/,
    );
});
