import { h } from '../core/dom.util.ts';
import type { Child } from '../core/types/child.type.ts';
import { t } from '../i18n/shell.text.ts';
import { formatCombo } from '../keymap/keyboard.service.ts';
import { finishDialog, openDialog } from '../widgets/dialog.component.ts';
import { createListbox } from '../widgets/listbox.component.ts';
import type { IPaletteOptions } from './interfaces/palette-options.interface.ts';
import type { Result } from './types/result.type.ts';

export const renderResult = (item: Result): Child[] => [
    h('span', { class: 'result__title' }, item.title),
    item.detail === undefined ? null : h('span', { class: 'result__detail' }, item.detail),
    'keys' in item && item.keys[0] !== undefined ? h('kbd', {}, formatCombo(item.keys[0])) : null,
];

/** Mod+K: run any command or jump to any record without touching the mouse. */
export async function openCommandPalette({
    commands,
    search,
    query: initialQuery = '',
}: IPaletteOptions): Promise<void> {
    let ticket = 0;
    const pick = (item: Result): void => finishDialog(input, item);
    const list = createListbox<Result>({ renderItem: renderResult, onPick: pick });
    const input = h('input', {
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        'aria-controls': list.el.id,
        placeholder: t('Type a command or search'),
    });

    async function update(): Promise<void> {
        const query = input.value.trim().toLowerCase();
        const current = ++ticket;
        const matched = commands.filter((command) =>
            `${command.title} ${command.detail ?? ''}`.toLowerCase().includes(query),
        );
        // The commands at once: Enter pressed while records are still on their way must not run
        // a command that what was typed has ruled out.
        list.setItems(matched);
        if (query.length < 2) return;
        const records = await search(query);
        if (current !== ticket || records.length === 0) return;
        // The arrows may have moved while the records were read.
        list.setItems([...matched, ...records], Math.max(0, list.index));
    }

    input.addEventListener('input', () => void update());
    input.addEventListener('keydown', (event) => {
        if (list.handleKey(event) || event.key !== 'Enter') return;
        event.preventDefault();
        if (list.current !== null) pick(list.current);
    });

    const closed = openDialog<Result>({
        title: t('Search and commands'),
        className: 'dialog--palette',
        body: h('div', {}, input, list.el),
    });
    input.value = initialQuery;
    input.focus();
    void update();

    const chosen = await closed;
    chosen?.run();
}
