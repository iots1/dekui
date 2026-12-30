import { h, uid, type Child } from '../core/dom.util.ts';

interface ListboxOptions<Item> {
    renderItem: (item: Item) => Child;
    onPick: (item: Item) => void;
    onHighlight?: (item: Item | null, itemId: string | null) => void;
    className?: string;
}

export interface Listbox<Item> {
    el: HTMLUListElement;
    setItems: (items: Item[], active?: number) => void;
    highlight: (index: number) => void;
    readonly current: Item | null;
    readonly index: number;
    readonly size: number;
    /** True when the list took the key. */
    handleKey: (event: KeyboardEvent) => boolean;
}

/**
 * Arrow-key list that keeps focus in the owning input. Used by combobox, command
 * palette, dashboard search. handleKey() returns true when it consumed the event.
 */
export function createListbox<Item>({
    renderItem,
    onPick,
    onHighlight,
    className = 'listbox',
}: ListboxOptions<Item>): Listbox<Item> {
    const id = uid('listbox');
    const el = h('ul', { class: className, role: 'listbox', id });
    let items: Item[] = [];
    let index = -1;

    function highlight(next: number): void {
        index = items.length > 0 ? (next + items.length) % items.length : -1;
        [...el.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === index)));
        el.children[index]?.scrollIntoView({ block: 'nearest' });
        onHighlight?.(items[index] ?? null, el.children[index]?.id ?? null);
    }

    function setItems(next: Item[], active = 0): void {
        items = next;
        el.replaceChildren(
            ...items.map((item, i) =>
                h(
                    'li',
                    {
                        role: 'option',
                        id: `${id}-${i}`,
                        onmousedown: (e) => e.preventDefault(), // keep focus in the input
                        onclick: () => onPick(item),
                    },
                    renderItem(item),
                ),
            ),
        );
        highlight(Math.min(active, items.length - 1));
    }

    return {
        el,
        setItems,
        highlight,
        get current(): Item | null {
            return items[index] ?? null;
        },
        get index(): number {
            return index;
        },
        get size(): number {
            return items.length;
        },
        handleKey(event): boolean {
            if (items.length === 0 || event.ctrlKey || event.metaKey || event.altKey) return false;
            if (event.key === 'ArrowDown') highlight(index + 1);
            else if (event.key === 'ArrowUp') highlight(index - 1);
            else return false;
            event.preventDefault();
            return true;
        },
    };
}
