import type { ILookupItem } from './lookup-item.interface.ts';

export interface ILookupOptions<Item extends ILookupItem> {
    id?: string;
    search: (keyword: string) => Promise<Item[]>;
    onPick: (item: Item) => void;
    placeholder?: string;
    label?: string;
    minLength?: number;
    isPickOnly?: boolean;
}
