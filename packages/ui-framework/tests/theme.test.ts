import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

import { isThemeFile, isThemeIndex } from '../src/theme-file.util.ts';
import { createThemeManager, toCssVariables } from '../src/theme.service.ts';
import type { Tokens } from '../src/types/tokens.type.ts';

const load = async (id: string): Promise<unknown> =>
    JSON.parse(await readFile(new URL(`../themes/${id}.json`, import.meta.url), 'utf8'));

async function tokensOf(id: string): Promise<Tokens> {
    const file = await load(id);
    assert.ok(isThemeFile(file) && file.tokens !== undefined, `${id} is no theme with tokens`);
    return file.tokens;
}

function fakeRoot(): { variables: Map<string, string>; root: HTMLElement } {
    const variables = new Map<string, string>();
    const setProperty = (name: string, value: string): void => {
        variables.set(name, value);
    };
    // Node has no DOM: this is all the theme manager touches of an element.
    return { variables, root: { dataset: {}, style: { setProperty } } as HTMLElement };
}
const memory = (entries: [string, string][] = []): Pick<Storage, 'getItem' | 'setItem'> => {
    const map = new Map(entries);
    return {
        getItem: (key) => map.get(key) ?? null,
        setItem: (key, value): void => {
            map.set(key, value);
        },
    };
};

const { css } = sass.compile(fileURLToPath(new URL('../styles/index.scss', import.meta.url)));

test('colours come from themes, never from the styles', () => {
    assert.deepEqual(css.match(/#[0-9a-f]{3,8}\b|rgba?\(/gi), null);
});

test('no Sass expression survives into the CSS', () => {
    // At-rules Sass does not know, such as @container, need #{} around variables.
    assert.deepEqual(css.match(/\$[a-z-]+/gi), null);
});

test('the framework knows nothing about any application', () => {
    assert.deepEqual(css.match(/guest|reservation|housekeep|hotel/gi), null);
});

test('every variable the styles use is defined by the default theme', async () => {
    const used = new Set([...css.matchAll(/var\((--[a-z-]+)/g)].map(([, name = '']) => name));
    const defined = new Set(toCssVariables(await tokensOf('default-theme')).map(([name]) => name));
    assert.deepEqual(
        [...used].filter((name) => !defined.has(name)),
        [],
    );
});

test('other themes only override tokens that exist', async () => {
    const base = new Set(toCssVariables(await tokensOf('default-theme')).map(([name]) => name));
    const index = await load('index');
    assert.ok(isThemeIndex(index));
    for (const id of index.themes) {
        const unknown = toCssVariables(await tokensOf(id)).filter(([name]) => !base.has(name));
        assert.deepEqual(unknown, [], id);
    }
});

test('switching applies a full theme, remembers it, and survives an unknown saved id', async () => {
    const { variables, root } = fakeRoot();
    const themes = await createThemeManager({
        load,
        root,
        storageKey: 'dekui.theme',
        storage: memory([['dekui.theme', 'removed-theme']]),
    });
    assert.equal(themes.current, 'default-theme');
    const light = variables.get('--color-text');
    themes.apply('dark-theme');
    assert.notEqual(variables.get('--color-text'), light);
    assert.equal(variables.get('--radius-window'), '14px'); // inherited through "extends"
    themes.apply('default-theme');
    assert.equal(variables.get('--color-text'), light);
});

const rule = (selector: string): string =>
    new RegExp(`^${selector} \\{([^}]*)\\}`, 'm').exec(css)?.[1] ?? '';

test('a stretched layout does not pull a combobox away from its arrow and list', () => {
    // Both are placed against the box, so the box has to stay as tall as the input in it.
    assert.match(rule('\\.combobox'), /height: fit-content/);
    assert.match(rule('\\.combobox input\\[type=text\\]'), /display: block/);
    assert.match(rule('\\.field'), /align-content: start/);
});

test('a select takes the font of the page, so it is as tall as the fields beside it', () => {
    const selectors = /([^{}]*)\{[^{}]*\bfont: inherit;/.exec(css)?.[1] ?? '';
    assert.match(selectors, /\bselect\b/);
});

test('what is picked in a row of choices has its words and its background from one rule', () => {
    // A theme sets --color-accent and --color-accent-text to be read on each other.
    const picked = [...css.matchAll(/([^{}]*segmented[^{}]*\[aria-pressed=true\])\s*\{([^}]*)\}/g)];
    assert.equal(picked.length, 1, picked.map(([, selector]) => selector).join());
    assert.match(
        picked[0]?.[2] ?? '',
        /background: var\(--color-accent\);\s*color: var\(--color-accent-text\)/,
    );
});

test('a key cap can be read on whatever colour it stands on', () => {
    // The text of a dark theme is as light as the accent under a button.
    assert.match(rule('kbd'), /(?<!-)color: inherit/);
});
