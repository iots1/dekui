// themes/*.json -> dist/themes/<id>.css, so the framework can be used without JavaScript.
// A page that switches themes reads the JSON at run time (src/theme.service.ts).
import { mkdir, readFile, writeFile } from 'node:fs/promises';

import type { ITheme } from '../src/interfaces/theme.interface.ts';
import { isThemeFile, isThemeIndex } from '../src/theme-file.util.ts';
import { mergeTheme, toCssVariables } from '../src/theme.service.ts';
import type { ThemeFile } from '../src/types/theme-file.type.ts';

const read = async (id: string): Promise<unknown> =>
    JSON.parse(await readFile(new URL(`../themes/${id}.json`, import.meta.url), 'utf8'));
const out = new URL('../dist/themes/', import.meta.url);
await mkdir(out, { recursive: true });

// A build stops at a broken theme; a page leaves it out.
const readTheme = async (id: string): Promise<ThemeFile> => {
    const file = await read(id);
    if (!isThemeFile(file)) throw new Error(`themes/${id}.json is not a theme`);
    return file;
};
const whole = (file: ThemeFile): ITheme => ({ ...file, tokens: file.tokens ?? {} });

const index = await read('index');
if (!isThemeIndex(index)) throw new Error('themes/index.json is not a list of themes');
for (const id of index.themes) {
    const own = await readTheme(id);
    const theme =
        own.extends === undefined
            ? whole(own)
            : mergeTheme(whole(await readTheme(own.extends)), own);
    const selector = id === index.default ? ':root' : `[data-theme='${id}']`;
    const lines = toCssVariables(theme.tokens).map(([name, value]) => `    ${name}: ${value};`);
    lines.unshift(`    color-scheme: ${theme.colorScheme ?? 'light'};`);
    await writeFile(new URL(`${id}.css`, out), `${selector} {\n${lines.join('\n')}\n}\n`);
}
