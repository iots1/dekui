/** A theme file is fetched, so what it holds is checked, and one that is broken costs only itself. */
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import type { IThemeManager } from '../src/interfaces/theme-manager.interface.ts';
import { isThemeFile, isThemeIndex } from '../src/theme-file.util.ts';
import { createThemeManager } from '../src/theme.service.ts';

const LIGHT = { label: 'Light', tokens: { color: { text: 'black' }, space: { gap: 8 } } };
const DARK = { label: 'Dark', extends: 'light', tokens: { color: { text: 'white' } } };
const INDEX = { default: 'light', themes: ['light', 'dark'] };

/** The themes of these files, with `saved` as the choice of the last visit, and what was reported. */
async function themesOf(
    files: Record<string, unknown>,
    saved: string | null = null,
): Promise<{ themes: IThemeManager; variables: Map<string, string>; reports: string[] }> {
    const variables = new Map<string, string>();
    const setProperty = (name: string, value: string): void => {
        variables.set(name, value);
    };
    const report = mock.method(console, 'error', () => undefined);
    try {
        const themes = await createThemeManager({
            load: (id) =>
                id in files ? Promise.resolve(files[id]) : Promise.reject(new Error('unreadable')),
            // Node has no DOM: this is all the theme manager touches of an element.
            root: { dataset: {}, style: { setProperty } } as HTMLElement,
            storage: { getItem: () => saved, setItem: () => undefined },
        });
        const reports = report.mock.calls.map(({ arguments: [error] }: { arguments: unknown[] }) =>
            String(error),
        );
        return { themes, variables, reports };
    } finally {
        report.mock.restore();
    }
}

test('a theme file is a theme only when every field it has is what it should be', () => {
    for (const good of [LIGHT, DARK, {}, { colorScheme: 'dark' }]) assert.ok(isThemeFile(good));
    const bad: unknown[] = [
        null,
        [],
        'light',
        { ...LIGHT, label: { en: 'Light' } },
        { ...LIGHT, colorScheme: 1 },
        { ...LIGHT, extends: null },
        { ...LIGHT, tokens: 'red' },
        { ...LIGHT, tokens: { color: 'red' } },
        { ...LIGHT, tokens: { color: { text: { light: 'black' } } } },
        { ...LIGHT, tokens: { color: { text: null } } },
    ];
    for (const file of bad) assert.equal(isThemeFile(file), false, JSON.stringify(file));
});

test('an index names its default and lists its themes', () => {
    assert.ok(isThemeIndex(INDEX));
    const bad: unknown[] = [
        null,
        { themes: ['light'] },
        { default: 'light', themes: 'light' },
        { default: 'light', themes: [1] },
    ];
    for (const file of bad) assert.equal(isThemeIndex(file), false, JSON.stringify(file));
});

test('a theme that cannot be used is reported and not offered, and the others stay', async () => {
    const broken: Record<string, unknown>[] = [
        { dark: { ...DARK, tokens: 'red' } },
        { dark: null },
        { dark: { ...DARK, extends: 'gone' } },
        { dark: { ...DARK, extends: 'dark' } },
        {},
    ];
    for (const files of broken) {
        // It was the choice of the last visit too: the page falls back to the default.
        const all = { index: INDEX, light: LIGHT, ...files };
        const { themes, variables, reports } = await themesOf(all, 'dark');
        const name = JSON.stringify(files);
        assert.deepEqual(themes.list(), [{ id: 'light', label: 'Light' }], name);
        assert.equal(themes.current, 'light', name);
        assert.deepEqual([...variables.keys()], ['--color-text', '--space-gap'], name);
        assert.equal(reports.length, 1, name);
        assert.match(reports[0] ?? '', /dark/, name);
    }
});

test('a theme without a label goes by its own id, not by the label of its base', async () => {
    const dark = { extends: 'light' };
    const { themes } = await themesOf({ index: INDEX, light: LIGHT, dark });
    assert.deepEqual(themes.list(), [
        { id: 'light', label: 'Light' },
        { id: 'dark', label: 'dark' },
    ]);
});

test('themes that extend each other in a circle are not offered', async () => {
    const files = {
        index: { default: 'light', themes: ['light', 'a', 'b'] },
        light: LIGHT,
        a: { extends: 'b' },
        b: { extends: 'a' },
    };
    const { themes } = await themesOf(files);
    assert.deepEqual(themes.list(), [{ id: 'light', label: 'Light' }]);
});

test('without its index or its default theme there is nothing to fall back to', async () => {
    const dark = { ...LIGHT, label: 'Dark' };
    await assert.rejects(themesOf({ index: { themes: [] } }), /index/);
    await assert.rejects(themesOf({ index: INDEX, light: { tokens: [1] }, dark }), /light/);
});
