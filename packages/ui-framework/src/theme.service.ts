/**
 * Themes are JSON files in themes/, listed by themes/index.json.
 * Each token becomes a CSS variable: tokens.color.accent -> --color-accent.
 * A theme with "extends" only states what differs from its base.
 */
import type { IThemeIndex } from './interfaces/theme-index.interface.ts';
import type { IThemeManager } from './interfaces/theme-manager.interface.ts';
import type { IThemeOptions } from './interfaces/theme-options.interface.ts';
import type { ITheme } from './interfaces/theme.interface.ts';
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
        [...groups].map((g) => [g, { ...base.tokens[g], ...theme.tokens?.[g] }]),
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

export async function createThemeManager({
    load = loadFile,
    storage = localStorage,
    storageKey = 'theme',
    root = document.documentElement,
}: IThemeOptions = {}): Promise<IThemeManager> {
    const index = (await load('index')) as IThemeIndex;
    const files = new Map(
        await Promise.all(
            index.themes.map(async (id) => [id, (await load(id)) as ThemeFile] as const),
        ),
    );
    const resolve = (id: string): ITheme => {
        const theme = files.get(id);
        if (theme === undefined) throw new Error(`theme ${id} is not in themes/index.json`);
        if (theme.extends !== undefined) return mergeTheme(resolve(theme.extends), theme);
        return { ...theme, tokens: theme.tokens ?? {} };
    };
    let current = index.default;

    function apply(id: string): void {
        current = files.has(id) ? id : index.default;
        const theme = resolve(current);
        for (const [name, value] of toCssVariables(theme.tokens))
            root.style.setProperty(name, value);
        root.style.colorScheme = theme.colorScheme ?? 'light';
        root.dataset.theme = current;
        root.ownerDocument
            ?.querySelector('meta[name="theme-color"]')
            ?.setAttribute('content', String(theme.tokens['color']?.['chrome']));
        storage.setItem(storageKey, current);
    }

    apply(storage.getItem(storageKey) ?? index.default);

    return {
        list: () => index.themes.map((id) => ({ id, label: files.get(id)?.label ?? id })),
        apply,
        get current(): string {
            return current;
        },
    };
}
