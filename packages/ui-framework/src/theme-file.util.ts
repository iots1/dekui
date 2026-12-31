/** What a file in themes/ must hold before it is used: it is fetched, and a type checks nothing. */
import type { IThemeIndex } from './interfaces/theme-index.interface.ts';
import type { ThemeFile } from './types/theme-file.type.ts';
import type { Tokens } from './types/tokens.type.ts';

// The kit's guardOf is out of reach here: desktop-shell depends on this package.
const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const isTextOrMissing = (value: unknown): value is string | undefined =>
    value === undefined || typeof value === 'string';

const isTokenValue = (value: unknown): value is string | number =>
    typeof value === 'string' || Number.isFinite(value);

const isTokens = (value: unknown): value is Tokens =>
    isRecord(value) &&
    Object.values(value).every(
        (group) => isRecord(group) && Object.values(group).every(isTokenValue),
    );

export const isThemeIndex = (value: unknown): value is IThemeIndex =>
    isRecord(value) &&
    typeof value['default'] === 'string' &&
    Array.isArray(value['themes']) &&
    value['themes'].every((id) => typeof id === 'string');

export const isThemeFile = (value: unknown): value is ThemeFile =>
    isRecord(value) &&
    isTextOrMissing(value['label']) &&
    isTextOrMissing(value['colorScheme']) &&
    isTextOrMissing(value['extends']) &&
    (value['tokens'] === undefined || isTokens(value['tokens']));
