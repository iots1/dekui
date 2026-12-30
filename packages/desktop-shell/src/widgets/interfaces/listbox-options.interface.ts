import type { Child } from '../../core/types/child.type.ts';

export interface IListboxOptions<Item> {
    renderItem: (item: Item) => Child;
    onPick: (item: Item) => void;
    onHighlight?: (item: Item | null, itemId: string | null) => void;
    className?: string;
}
