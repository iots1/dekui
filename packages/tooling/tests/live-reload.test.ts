/** The dev server swaps stylesheets in place and reloads the page for everything else. */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { Script } from 'node:vm';

import { CLIENT_SCRIPT, eventFor } from '../src/site/live-reload.service.ts';

test('only built stylesheets are swapped without a reload', () => {
    const built = [
        join('..', '..', 'packages', 'ui-framework', 'dist', 'framework.css'),
        join('dist', 'app.css'),
    ];
    assert.equal(eventFor(built), 'css');
    assert.equal(eventFor([join('src', 'main.ts')]), 'reload');
    assert.equal(eventFor([...built, join('themes', 'dark-theme.json')]), 'reload');
});

test('the browser script is valid JavaScript on its own', () => {
    assert.doesNotThrow(() => new Script(CLIENT_SCRIPT));
});
