import type { Child } from '../../core/types/child.type.ts';

export interface IRecordListOptions<Item> {
    label: string;
    /** Shown when there is nothing in the list. */
    empty: string;
    render: (item: Item, index: number) => Child;
    onOpen?: (item: Item, index: number) => void;
    onRemove?: (item: Item, index: number) => void;
    /** `code` is the physical key. True when the page used the key. */
    onKey?: (item: Item, key: string, code: string) => boolean;
}
