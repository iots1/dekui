/** One kebab-case name -> every spelling the generated code needs. */
import { KEBAB_NAME } from './constants/names.constants.ts';

export class CliError extends Error {}

export function assertKebab(name: string, what: string): string {
    if (!KEBAB_NAME.test(name)) throw new CliError(`${what} must be kebab-case, got "${name}"`);
    return name;
}

export const pascal = (name: string): string =>
    name
        .split('-')
        .map((word) => word.slice(0, 1).toUpperCase() + word.slice(1))
        .join('');

export const camel = (name: string): string => {
    const joined = pascal(name);
    return joined.slice(0, 1).toLowerCase() + joined.slice(1);
};

/** 'room-types' -> 'ROOM_TYPES' */
export const screaming = (name: string): string => name.toUpperCase().replaceAll('-', '_');

/** 'room-types' -> 'room_types' */
export const snake = (name: string): string => name.replaceAll('-', '_');

/** 'room-types' -> 'Room types', for a title nobody gave. */
export const sentence = (name: string): string => {
    const words = name.replaceAll('-', ' ');
    return words.slice(0, 1).toUpperCase() + words.slice(1);
};

/** A page is named for many, its record for one. Irregular words: pass --record. */
export function singular(name: string): string {
    if (name.endsWith('ies')) return `${name.slice(0, -3)}y`;
    if (/(s|x|z|ch|sh)es$/.test(name)) return name.slice(0, -2);
    return name.endsWith('s') && !name.endsWith('ss') ? name.slice(0, -1) : name;
}
