/** Guards for what comes from outside, such as an answer of the server, and ways to join them. */

import type { ILocalizedText } from '../i18n/interfaces/localized-text.interface.ts';
import { isRecord } from './object.util.ts';
import type { FieldGuards } from './types/field-guards.type.ts';
import type { Guard } from './types/guard.type.ts';

export const isText: Guard<string> = (value: unknown): value is string => typeof value === 'string';

export const isNumber: Guard<number> = (value: unknown): value is number => Number.isFinite(value);

export const isFlag: Guard<boolean> = (value: unknown): value is boolean =>
    typeof value === 'boolean';

export const nullOr =
    <Value>(isValue: Guard<Value>): Guard<Value | null> =>
    (value: unknown): value is Value | null =>
        value === null || isValue(value);

export const undefinedOr =
    <Value>(isValue: Guard<Value>): Guard<Value | undefined> =>
    (value: unknown): value is Value | undefined =>
        value === undefined || isValue(value);

export const listOf =
    <Value>(isValue: Guard<Value>): Guard<Value[]> =>
    (value: unknown): value is Value[] =>
        Array.isArray(value) && value.every((item) => isValue(item));

/** For a union: a `Record` of it names every member, so a new one is not forgotten. */
export const keyOf =
    <Key extends string>(table: Record<Key, unknown>): Guard<Key> =>
    (value: unknown): value is Key =>
        typeof value === 'string' && Object.hasOwn(table, value);

/** An object with these fields. What else it holds is not looked at. */
export function guardOf<Value extends object>(fields: FieldGuards<Value>): Guard<Value> {
    const checks = Object.entries<Guard<unknown>>(fields);
    return (value: unknown): value is Value =>
        isRecord(value) && checks.every(([key, isField]) => isField(value[key]));
}

export const isLocalizedText: Guard<ILocalizedText> = guardOf<ILocalizedText>({
    th: nullOr(isText),
    en: nullOr(isText),
});
