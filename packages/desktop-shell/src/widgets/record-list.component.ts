import { h, type Child } from '../core/dom.util.ts';

interface RecordListOptions<Item> {
    label: string;
    /** Shown when there is nothing in the list. */
    empty: string;
    render: (item: Item, index: number) => Child;
    onOpen?: (item: Item, index: number) => void;
    onRemove?: (item: Item, index: number) => void;
    /** `code` is the physical key. True when the page used the key. */
    onKey?: (item: Item, key: string, code: string) => boolean;
}

export interface RecordList<Item> {
    el: HTMLUListElement;
    set: (items: Item[]) => void;
    focus: () => void;
    setDisabled: (isDisabled: boolean) => void;
}

/**
 * A list you can work with from the keyboard: ↑↓ moves, Enter opens, Delete removes,
 * and `onKey(item, key)` handles page specific keys.
 */
export function createRecordList<Item>({
    label,
    empty,
    render,
    onOpen,
    onRemove,
    onKey,
}: RecordListOptions<Item>): RecordList<Item> {
    const el = h('ul', { class: 'records', 'aria-label': label });
    let items: Item[] = [];
    let disabled = false;

    // An emptied list keeps the keyboard on its "nothing here" line.
    const focusAt = (i: number): void => {
        const row = el.querySelectorAll('li')[Math.max(0, Math.min(items.length - 1, i))];
        (row?.querySelector('button') ?? row)?.focus();
    };

    function set(next: Item[]): void {
        const held = [...el.children].findIndex((li) => li.contains(document.activeElement));
        items = next;
        el.replaceChildren(
            ...(items.length > 0
                ? items.map((item, i) =>
                      h(
                          'li',
                          {},
                          h(
                              'button',
                              {
                                  type: 'button',
                                  class: 'records__row',
                                  tabindex: i === 0 ? 0 : -1,
                                  onclick: () => {
                                      if (!disabled) onOpen?.(item, i);
                                  },
                                  onkeydown: (event) => {
                                      if (event.ctrlKey || event.metaKey || event.altKey) return;
                                      if (event.key === 'ArrowDown') focusAt(i + 1);
                                      else if (event.key === 'ArrowUp') focusAt(i - 1);
                                      else if (
                                          event.key === 'Delete' ||
                                          event.key === 'Backspace'
                                      ) {
                                          if (!disabled) onRemove?.(item, i);
                                      } else if (
                                          disabled ||
                                          onKey?.(item, event.key, event.code) !== true
                                      )
                                          return;
                                      event.preventDefault();
                                  },
                              },
                              render(item, i),
                          ),
                      ),
                  )
                : [h('li', { class: 'empty', tabindex: -1 }, empty)]),
        );
        if (held >= 0) focusAt(held);
    }

    set([]);
    return {
        el,
        set,
        focus: () => focusAt(0),
        setDisabled: (value): void => {
            disabled = value;
        },
    };
}
