/**
 * The words typed, or with `isPickOnly` the id of the row picked, for as long as its words stand
 * in the box. `picked` is the row that a value loaded into the form stands for.
 */
import type { ILookupItem } from './interfaces/lookup-item.interface.ts';
import type { ILookupValue } from './interfaces/lookup-value.interface.ts';

const idOf = (item: ILookupItem): string => item.id ?? item.label;

export function createLookupValue(isPickOnly: boolean, picked?: ILookupItem): ILookupValue {
    let held: ILookupItem | undefined;
    const standing = (text: string): ILookupItem | undefined =>
        held !== undefined && held.label.trim() === text.trim() ? held : undefined;

    return {
        pick(item): void {
            held = item;
        },
        load(value): string {
            if (!isPickOnly) return value;
            held = picked !== undefined && idOf(picked) === value ? picked : undefined;
            return held?.label ?? '';
        },
        valueOf(text): string | null {
            const typed = text.trim();
            if (typed === '') return null;
            if (!isPickOnly) return typed;
            const item = standing(typed);
            return item === undefined ? null : idOf(item);
        },
        isUnmatched: (text) => isPickOnly && text.trim() !== '' && standing(text) === undefined,
    };
}
