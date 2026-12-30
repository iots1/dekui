import { h } from '../core/dom.util.ts';
import { comboFromEvent } from '../keymap/keyboard.service.ts';
import { createListbox } from './listbox.component.ts';

export interface LookupItem {
    label: string;
    code?: string;
}

interface LookupOptions<Item extends LookupItem> {
    id?: string;
    search: (keyword: string) => Promise<Item[]>;
    onPick: (item: Item) => void;
    placeholder?: string;
    label?: string;
    minLength?: number;
    isPickOnly?: boolean;
}

export interface Lookup {
    el: HTMLElement;
    input: HTMLInputElement;
    clear: () => void;
}

/**
 * Type-ahead against the server. Typed text is
 * kept, unless `isPickOnly`: then only a picked row counts.
 */
export function createLookup<Item extends LookupItem>(options: LookupOptions<Item>): Lookup {
    const { id, search, onPick, placeholder, label, minLength = 1, isPickOnly = false } = options;
    const input = h('input', {
        id,
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        placeholder,
        'aria-label': label,
        role: 'combobox',
        'aria-expanded': 'false',
        'aria-autocomplete': 'list',
    });
    let ticket = 0;
    let open = false;
    let pending = false; // the rows do not match what is typed yet

    const list = createListbox<Item>({
        className: 'listbox listbox--popup',
        renderItem: (o) => [
            o.code !== undefined ? h('b', {}, o.code) : null,
            h('span', {}, o.label),
        ],
        onPick: (option) => choose(option),
        onHighlight: (_, itemId) => input.setAttribute('aria-activedescendant', itemId ?? ''),
    });
    list.el.hidden = true;
    input.setAttribute('aria-controls', list.el.id);

    function close(): void {
        ticket++;
        open = false;
        pending = false;
        list.el.hidden = true;
        input.setAttribute('aria-expanded', 'false');
    }

    function choose(option: Item): void {
        close();
        input.value = option.label;
        onPick(option);
    }

    async function show(): Promise<void> {
        const keyword = input.value.trim();
        if (keyword.length < minLength) {
            close();
            return;
        }
        const current = ++ticket;
        pending = true;
        const options = await search(keyword).catch(() => []);
        if (current !== ticket || document.activeElement !== input) return;
        pending = false;
        open = options.length > 0;
        list.el.hidden = !open;
        input.setAttribute('aria-expanded', String(open));
        list.setItems(options.slice(0, 30));
    }

    input.addEventListener('input', () => void show());
    input.addEventListener('blur', close);
    input.addEventListener('keydown', (event) => {
        // Until the rows are in, Enter (Mod+Enter included) may not save half a name or take
        // a row found for an earlier keyword.
        if (pending && event.key === 'Enter') {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (open && list.handleKey(event)) return;
        // A code that matched nothing must not fall through to the page's Enter.
        const isUnpicked = isPickOnly && !open && input.value.trim() !== '';
        if (isUnpicked && comboFromEvent(event) === 'Enter') {
            event.preventDefault();
            void show();
            return;
        }
        if (!open && event.key === 'ArrowDown') {
            event.preventDefault();
            void show();
            return;
        }
        if (!open) return;
        if (event.key === 'Enter' && list.current !== null) {
            event.preventDefault();
            event.stopPropagation();
            choose(list.current);
        } else if (event.key === 'Tab' && list.current !== null && !pending) choose(list.current);
        else if (event.key === 'Escape') {
            event.preventDefault();
            close();
        }
    });

    return {
        el: h('div', { class: 'combobox' }, input, list.el),
        input,
        clear: (): void => {
            input.value = '';
            close();
        },
    };
}
