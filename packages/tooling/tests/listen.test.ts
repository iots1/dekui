/** Two applications of one repository are started with the same port. */
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { test, type TestContext } from 'node:test';

import { isTaken, listenOn } from '../src/site/listen.util.ts';

/** A server that is closed when its test ends. */
function serverOf(t: TestContext): Server {
    const server = createServer();
    t.after(() => server.close());
    return server;
}

/** A port that something listens on: one that the system picked. */
async function takenPort(t: TestContext): Promise<number> {
    const server = serverOf(t);
    await listenOn(server, 0, 1);
    const address = server.address();
    assert.ok(typeof address === 'object' && address !== null);
    return address.port;
}

test('a port that is taken is passed over for a free one', async (t) => {
    const taken = await takenPort(t);
    const server = serverOf(t);
    const port = await listenOn(server, taken, 20);
    assert.ok(port > taken, String(port));
    const address = server.address();
    assert.ok(typeof address === 'object' && address !== null);
    assert.equal(address.port, port);
});

test('a port that was asked for is taken, or nothing is', async (t) => {
    const taken = await takenPort(t);
    const server = serverOf(t);
    await assert.rejects(listenOn(server, taken, 1), isTaken);
    assert.equal(server.listening, false);
});
