import type { ILookupItem } from './lookup-item.interface.ts';

export interface ILookupOptions<Item extends ILookupItem> {
    id?: string;
    /**
     * Asked at each letter that is typed. `signal` gives the search up, when another letter follows,
     * a row is picked or the field is left: hand it to every request that the search makes.
     */
    search: (keyword: string, signal: AbortSignal) => Promise<Item[]>;
    onPick: (item: Item) => void;
    placeholder?: string;
    label?: string;
    minLength?: number;
    isPickOnly?: boolean;
}
