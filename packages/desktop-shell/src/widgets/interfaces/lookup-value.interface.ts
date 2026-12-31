import type { ILookupItem } from './lookup-item.interface.ts';

/** What a lookup field holds, apart from the words in its box. */
export interface ILookupValue {
    pick: (item: ILookupItem) => void;
    /** A value is put into the field: the words the box then shows. */
    load: (value: string) => string;
    /** The value of the field for these words, or null when there is none. */
    valueOf: (text: string) => string | null;
    /** Words that stand for no row, in a field that takes only a row. */
    isUnmatched: (text: string) => boolean;
}
