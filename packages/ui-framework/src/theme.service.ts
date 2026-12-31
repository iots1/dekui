/**
 * Themes are JSON files in themes/, listed by themes/index.json.
 * Each token becomes a CSS variable: tokens.color.accent -> --color-accent.
 * A theme with "extends" only states what differs from its base.
 */
import type { IThemeManager } from './interfaces/theme-manager.interface.ts';
import type { IThemeOptions } from './interfaces/theme-options.interface.ts';
import type { ITheme } from './interfaces/theme.interface.ts';
import { isThemeFile, isThemeIndex } from './theme-file.util.ts';
import type { ThemeFile } from './types/theme-file.type.ts';
import type { Tokens } from './types/tokens.type.ts';

export const toCssVariables = (tokens: Tokens): [name: string, value: string][] =>
    Object.entries(tokens).flatMap(([group, values]) =>
        Object.entries(values).map<[string, string]>(([name, value]) => [
            `--${group}-${name}`,
            String(value),
        ]),
    );

export function mergeTheme(base: ITheme, theme: ThemeFile): ITheme {
    const groups = new Set([...Object.keys(base.tokens), ...Object.keys(theme.tokens ?? {})]);
    const tokens = Object.fromEntries(
        [...groups].map((group) => [group, { ...base.tokens[group], ...theme.tokens?.[group] }]),
    );
    return { ...base, ...theme, tokens };
}

/** A file of this package's assets/ folder: icons, fonts and wallpapers. */
export const assetUrl = (path: string): string =>
    new URL(`../assets/${path}`, import.meta.url).href;

const loadFile = async (id: string): Promise<unknown> => {
    const response = await fetch(new URL(`../themes/${id}.json`, import.meta.url));
    if (!response.ok) throw new Error(`theme file ${id}.json not found`);
    return response.json();
};

/** The theme with everything it extends; `above` are the themes that led to it. */
export function resolveTheme(
    id: string,
    files: ReadonlyMap<string, ThemeFile>,
    above: readonly string[] = [],
): ITheme {
    const path = [...above, id];
    if (above.includes(id)) throw new Error(`themes extend each other: ${path.join(' > ')}`);
    const file = files.get(id);
    if (file === undefined) throw new Error(`no theme to use: ${path.join(' > ')}`);
    if (file.extends === undefined) return { ...file, tokens: file.tokens ?? {} };
    return mergeTheme(resolveTheme(file.extends, files, path), file);
}

/** The themes that can be used. One that is broken is reported, and the others stay. */
async function loadThemes(
    ids: readonly string[],
    load: (id: string) => Promise<unknown>,
): Promise<Map<string, ITheme>> {
    const leaveOut = (id: string, error: unknown): void => {
        console.error(`theme ${id} is left out:`, error);
    };
    const files = new Map<string, ThemeFile>();
    const readTheme = async (id: string): Promise<void> => {
        try {
            const file = await load(id);
            if (!isThemeFile(file)) throw new Error(`themes/${id}.json is not a theme`);
            files.set(id, file);
        } catch (error) {
            leaveOut(id, error);
        }
    };
    await Promise.all(ids.map(readTheme));

    const themes = new Map<string, ITheme>();
    for (const id of ids) {
        const file = files.get(id);
        if (file === undefined) continue;
        try {
            // Its own label: two themes under the name of their base could not be told apart.
            themes.set(id, { ...resolveTheme(id, files), label: file.label ?? id });
        } catch (error) {
            leaveOut(id, error);
        }
    }
    return themes;
}

export async function createThemeManager({
    load = loadFile,
    storage = localStorage,
    storageKey = 'theme',
    root = document.documentElement,
}: IThemeOptions = {}): Promise<IThemeManager> {
    const index = await load('index');
    if (!isThemeIndex(index)) throw new Error('themes/index.json is not a list of themes');
    const themes = await loadThemes(index.themes, load);
    const fallback = themes.get(index.default);
    if (fallback === undefined) throw new Error(`no default theme: ${index.default}`);
    let current = index.default;

    const apply = (id: string): void => {
        const chosen = themes.get(id);
        current = chosen === undefined ? index.default : id;
        const theme = chosen ?? fallback;
        for (const [name, value] of toCssVariables(theme.tokens))
            root.style.setProperty(name, value);
        root.style.colorScheme = theme.colorScheme ?? 'light';
        root.dataset.theme = current;
        root.ownerDocument
            ?.querySelector('meta[name="theme-color"]')
            ?.setAttribute('content', String(theme.tokens['color']?.['chrome']));
        storage.setItem(storageKey, current);
    };

    apply(storage.getItem(storageKey) ?? index.default);

    return {
        list: () => [...themes].map(([id, { label }]) => ({ id, label: label ?? id })),
        apply,
        get current(): string {
            return current;
        },
    };
}
