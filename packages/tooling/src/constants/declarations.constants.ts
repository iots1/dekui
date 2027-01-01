/** Applications add to these by name, through `declare module`, so they take no prefix. */
export const INTERFACES_EXTENDED_BY_APPS: readonly string[] = ['Services'];

export const SHAPE_FILE: RegExp = /^(.+)\.(interface|type)\.ts$/;

/** A record: its shape, and for a model the guard that checks it. The kit's own models are rules. */
export const RECORD_FILE: RegExp = /(?:^|\/)(?:models\/(.+)\.model|dto\/(.+)\.dto)\.ts$/;

/** What checks a record is named for it: `isGuest`. */
export const GUARD_NAME: RegExp = /^is[A-Z]/;

export const CONSTANTS_FILE: RegExp = /\.constants\.ts$/;

/** How a constant is written. What is worked out when a program starts takes camelCase instead. */
export const CONSTANT_NAME: RegExp = /^[A-Z][A-Z0-9_]*$/;

/** The types that refuse a change, besides `readonly T[]`. */
export const READONLY_TYPES: readonly string[] = [
    'Readonly',
    'ReadonlyArray',
    'ReadonlyMap',
    'ReadonlySet',
];

/** The readonly type to name for each kind of value that can be changed. */
export const READONLY_FORMS = {
    object: '`Readonly<…>`',
    array: '`readonly T[]`',
    Map: '`ReadonlyMap<K, V>`',
    Set: '`ReadonlySet<T>`',
} as const;
