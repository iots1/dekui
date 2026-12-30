import { createDataGrid, h, localized, type DataGrid } from '@dekui/desktop-shell';

import type { Guest } from '../domain/guest.model.ts';
import { t } from '../guests.text.ts';

export interface GuestsView {
    el: HTMLElement;
    grid: DataGrid<Guest>;
    readonly keyword: string;
    focus: () => void;
    show: (rows: Guest[], options?: { reset?: boolean }) => void;
}

interface GuestsViewOptions {
    onFilter: () => void;
    onOpen: (row: Guest) => void;
    onAdd: () => void;
}

export function createGuestsView({ onFilter, onOpen, onAdd }: GuestsViewOptions): GuestsView {
    const input = h('input', {
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        class: 'toolbar__search',
        'aria-label': t('Search guests'),
        placeholder: t('Search by name, phone or e-mail'),
    });
    const grid = createDataGrid<Guest>({
        emptyText: t('No guest found'),
        onOpen,
        onDone: () => input.focus(),
        columns: [
            {
                title: t('Name'),
                render: (row): string => localized(row.name),
                sort: { value: (row): string => localized(row.name) },
            },
            { title: t('Phone'), render: (row): string => row.phone },
            {
                title: t('E-mail'),
                render: (row): string => row.email ?? '',
                sort: { value: (row): string => row.email ?? '' },
            },
        ],
    });
    input.setAttribute('aria-controls', grid.id);
    input.addEventListener('input', () => {
        onFilter();
    });
    input.addEventListener('keydown', (event) => {
        if (grid.handleKey(event)) return;
        if (event.key === 'Escape' && input.value !== '') {
            event.preventDefault();
            input.value = '';
            onFilter();
        }
    });

    return {
        el: h(
            'div',
            { class: 'list-page' },
            h('h1', { class: 'sr-only' }, t('Guests')),
            h(
                'div',
                { class: 'toolbar' },
                input,
                h(
                    'button',
                    { type: 'button', class: 'btn btn--primary', onclick: onAdd },
                    t('New guest'),
                    h('kbd', {}, 'Alt+A'),
                ),
            ),
            grid.el,
        ),
        grid,
        get keyword(): string {
            return input.value;
        },
        focus: () => input.focus(),
        show: (rows, options) => grid.setRows(rows, options),
    };
}
