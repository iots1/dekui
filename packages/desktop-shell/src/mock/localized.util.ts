/**
 * Two languages on the wire: a table keeps `name_th` and `name_en`, an answer holds one
 * `name: { th, en }`, and a body may be written either way.
 */
import type { IWarning } from './interfaces/warning.interface.ts';

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

export function collapsed(row: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(row)) {
        const base = /^(.+)_(th|en)$/.exec(key)?.[1];
        if (base === undefined) out[key] = value;
        // Both keys, even when a side was never written: the contract does not move.
        else out[base] = { th: row[`${base}_th`] ?? null, en: row[`${base}_en`] ?? null };
    }
    return out;
}

/** `{ name: { th } }` -> `{ name_th }`. A flat key sent as well wins, and that is said. */
export function flattened(
    body: Record<string, unknown>,
    columns: string[],
): { body: Record<string, unknown>; warnings: IWarning[] } {
    const out = { ...body };
    const warnings: IWarning[] = [];
    for (const [key, value] of Object.entries(body)) {
        const isPair = columns.includes(`${key}_th`) && columns.includes(`${key}_en`);
        if (!isPair || !isObject(value)) continue;
        Reflect.deleteProperty(out, key);
        for (const side of ['th', 'en']) {
            if (!(side in value)) continue;
            const flat = `${key}_${side}`;
            if (flat in body) {
                warnings.push({
                    code: 'LOCALIZED_INPUT_IGNORED',
                    detail: `${key}.${side} was ignored because ${flat} was sent`,
                });
            } else out[flat] = value[side];
        }
    }
    return { body: out, warnings };
}
