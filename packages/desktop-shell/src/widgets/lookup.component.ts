import { h } from '../core/dom.util.ts';
import { comboFromEvent } from '../keymap/keyboard.service.ts';
import { createAsker } from '../utils/asker.util.ts';
import type { ILookupItem } from './interfaces/lookup-item.interface.ts';
import type { ILookupOptions } from './interfaces/lookup-options.interface.ts';
import type { ILookup } from './interfaces/lookup.interface.ts';
import { createListbox } from './listbox.component.ts';

/**
 * Type-ahead against the server. Typed text is
 * kept, unless `isPickOnly`: then only a picked row counts.
 */
export function createLookup<Item extends ILookupItem>(options: ILookupOptions<Item>): ILookup {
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
    const finder = createAsker(search);
    let isOpen = false;
    let isPending = false; // the rows do not match what is typed yet

    const list = createListbox<Item>({
        className: 'listbox listbox--popup',
        renderItem: (option) => [
            option.code !== undefined ? h('b', {}, option.code) : null,
            h('span', {}, option.label),
        ],
        onPick: (option) => choose(option),
        onHighlight: (_, itemId) => input.setAttribute('aria-activedescendant', itemId ?? ''),
    });
    list.el.hidden = true;
    input.setAttribute('aria-controls', list.el.id);

    function close(): void {
        finder.drop();
        isOpen = false;
        isPending = false;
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
        isPending = true;
        const options = await finder.ask(keyword).catch(() => []);
        if (options === undefined || document.activeElement !== input) return;
        isPending = false;
        isOpen = options.length > 0;
        list.el.hidden = !isOpen;
        input.setAttribute('aria-expanded', String(isOpen));
        list.setItems(options.slice(0, 30));
    }

    input.addEventListener('input', () => void show());
    // As in a combobox: typing over a name already there asks for another one.
    input.addEventListener('focus', () => {
        input.select();
    });
    input.addEventListener('blur', close);
    input.addEventListener('keydown', (event) => {
        // Until the rows are in, Enter (Mod+Enter included) may not save half a name or take
        // a row found for an earlier keyword.
        if (isPending && event.key === 'Enter') {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (isOpen && list.handleKey(event)) return;
        // A code that matched nothing must not fall through to the page's Enter.
        const isUnpicked = isPickOnly && !isOpen && input.value.trim() !== '';
        if (isUnpicked && comboFromEvent(event) === 'Enter') {
            event.preventDefault();
            void show();
            return;
        }
        if (!isOpen && event.key === 'ArrowDown') {
            event.preventDefault();
            void show();
            return;
        }
        if (!isOpen) return;
        if (event.key === 'Enter' && list.current !== null) {
            event.preventDefault();
            event.stopPropagation();
            choose(list.current);
        } else if (event.key === 'Tab' && list.current !== null && !isPending) choose(list.current);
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
