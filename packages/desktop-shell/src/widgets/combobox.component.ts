import { h } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { listView, resolveCommit, takesHighlight } from './combobox-match.util.ts';
import { glyph } from './glyph.component.ts';
import type { IComboboxOptions } from './interfaces/combobox-options.interface.ts';
import type { ICombobox } from './interfaces/combobox.interface.ts';
import type { ICommit } from './interfaces/commit.interface.ts';
import type { IOption } from './interfaces/option.interface.ts';
import { createListbox } from './listbox.component.ts';
import type { OptionValue } from './types/option-value.type.ts';

/**
 * Type a code or part of the label, then Enter. For long or dependent lists, where a native
 * <select> would mean arrowing through every option.
 */
export function createCombobox<Item extends IOption>({
    id,
    getOptions,
    allowFree = false,
    fallback,
    onCommit,
}: IComboboxOptions<Item>): ICombobox {
    const input = h('input', {
        id,
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        role: 'combobox',
        'aria-expanded': 'false',
        'aria-autocomplete': 'list',
    });
    let value: OptionValue | null = null;
    let unmatched = false;
    let open = false;
    let arrowed = false;
    let asked = false; // the list was opened on purpose, not by editing the text
    let pickedKey: string | undefined;

    const list = createListbox<Item>({
        className: 'listbox listbox--popup',
        renderItem: (o) => [
            o.code !== undefined ? h('b', {}, o.code) : null,
            h('span', {}, o.label),
        ],
        onPick: (option) => {
            choose(option);
            close();
        },
        onHighlight: (_, itemId) => input.setAttribute('aria-activedescendant', itemId ?? ''),
    });
    input.setAttribute('aria-controls', list.el.id);
    list.el.hidden = true;

    const isLocked = (): boolean => input.readOnly || input.disabled;

    function show(query: string): void {
        if (isLocked()) return;
        const { rows, index } = listView(getOptions(), { value, query });
        arrowed = false;
        asked = false;
        open = rows.length > 0;
        list.el.hidden = !open;
        input.setAttribute('aria-expanded', String(open));
        list.setItems(rows, index);
    }

    /** The whole list, on request. */
    function ask(): void {
        show('');
        // With a value already there, Enter on a freshly opened list must not replace it.
        asked = value === null;
    }

    function close(): void {
        open = false;
        arrowed = false;
        asked = false;
        list.el.hidden = true;
        input.setAttribute('aria-expanded', 'false');
    }

    function apply({
        value: next,
        text,
        unmatched: isUnmatched = false,
        option,
    }: ICommit<Item>): void {
        const changed = next !== value || (option?.key !== undefined && option.key !== pickedKey);
        value = next;
        pickedKey = option?.key;
        unmatched = isUnmatched;
        input.value = text;
        if (changed) onCommit?.(value, option);
    }

    const choose = (option: Item): void =>
        apply({ value: option.value, text: option.text ?? option.label, option });

    /** Resolve whatever is typed (or arrowed to) into a value. */
    function commit(key?: string): void {
        if (isLocked()) return;
        const result = resolveCommit<Item>({
            options: getOptions(),
            value,
            text: input.value,
            highlighted: open ? list.current : null,
            picked: takesHighlight({ key, arrowed, asked }),
            allowFree,
        });
        close();
        if (result.value === null && fallback !== undefined) {
            const option = getOptions().find((o) => o.value === fallback);
            if (option !== undefined) choose(option);
            return;
        }
        apply(result);
    }

    input.addEventListener('input', () => {
        show(input.value);
    });
    input.addEventListener('focus', () => {
        input.select();
    });
    input.addEventListener('blur', () => {
        commit();
    });
    input.addEventListener('dblclick', ask);
    input.addEventListener('keydown', (event) => {
        if (event.altKey && event.key === 'ArrowDown') {
            event.preventDefault();
            ask();
            return;
        }
        if (open && list.handleKey(event)) {
            arrowed = true;
            return;
        }
        if (!open && event.key === 'ArrowDown') {
            event.preventDefault();
            ask();
            return;
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
            // With the list open, Enter picks a row and must not also submit the form.
            if (event.key === 'Enter' && open) event.preventDefault();
            commit(event.key);
        } else if (event.key === 'Escape' && open) {
            event.preventDefault();
            close();
        }
    });

    // For the mouse; the keyboard has ArrowDown, so it is not a tab stop.
    const toggle = h(
        'button',
        {
            type: 'button',
            class: 'combobox__toggle',
            tabindex: -1,
            'aria-label': t('Open the list'),
            // Focus stays in the box: leaving it would commit what is typed.
            onpointerdown: (event) => event.preventDefault(),
            onclick: () => {
                if (isLocked()) return;
                if (open) {
                    close();
                    return;
                }
                input.focus();
                ask();
            },
        },
        glyph('chevron-down'),
    );

    return {
        el: h('div', { class: 'combobox' }, input, toggle, list.el),
        input,
        get: () => value,
        set(next): void {
            const option = getOptions().find((o) => o.value === next);
            value = next ?? null;
            pickedKey = undefined;
            unmatched = false;
            input.value = option?.text ?? option?.label ?? String(next ?? '');
        },
        error: () => (unmatched ? t('No such option') : null),
    };
}
