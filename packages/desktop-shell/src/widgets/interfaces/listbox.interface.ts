export interface IListbox<Item> {
    el: HTMLUListElement;
    setItems: (items: Item[], active?: number) => void;
    highlight: (index: number) => void;
    readonly current: Item | null;
    readonly index: number;
    readonly size: number;
    /** True when the list took the key. */
    handleKey: (event: KeyboardEvent) => boolean;
}
