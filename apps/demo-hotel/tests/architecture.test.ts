import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { layerViolations } from '@dekui/tooling/architecture';

test('every layer imports only what it may', () => {
    assert.deepEqual(layerViolations(fileURLToPath(new URL('..', import.meta.url))), []);
});
