/** Between the path of a route and an address, which anybody can type. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pathOf, routeAt } from '../src/utils/route.util.ts';

const routes = [
    { name: 'guests.list', path: 'guests' },
    { name: 'stays.guest', path: 'guests/:guest/stays' },
];

test('an address is made only with every parameter that the path names', () => {
    assert.equal(pathOf('guests'), 'guests');
    assert.equal(pathOf('guests', { view: 'week' }), 'guests');
    assert.equal(pathOf('guests/:guest/stays', { guest: 'a/b %' }), 'guests/a%2Fb%20%25/stays');
    for (const params of [undefined, {}, { guest: '' }, { room: 'r1' }]) {
        assert.equal(pathOf('guests/:guest/stays', params), null, JSON.stringify(params));
    }
});

test('an address leads to its route with what it holds', () => {
    assert.deepEqual(routeAt(routes, 'guests'), { name: 'guests.list', params: {} });
    assert.deepEqual(routeAt(routes, 'guests/a%2Fb/stays'), {
        name: 'stays.guest',
        params: { guest: 'a/b' },
    });
});

test('an unknown address leads nowhere, and so does one that cannot be decoded', () => {
    for (const path of ['rooms', 'guests/%/stays', 'guests/%E0%A4%A/stays']) {
        assert.equal(routeAt(routes, path), null, path);
    }
});
