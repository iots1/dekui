import { createDataGrid, h, locale, localized } from '@dekui/desktop-shell';

import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { connectSearch } from '../../../../shared/view/search-box.util.ts';
import type { IGuest } from '../domain/interfaces/guest.interface.ts';
import { t } from '../guests.text.ts';
import type { IGuestsViewOptions } from './interfaces/guests-view-options.interface.ts';
import type { IGuestsView } from './interfaces/guests-view.interface.ts';

export function createGuestsView({
    canAdd,
    onFilter,
    onPage,
    onSort,
    onSearchKey,
    onOpen,
    onAdd,
}: IGuestsViewOptions): IGuestsView {
    const input = h('input', {
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        class: 'toolbar__search',
        'aria-label': t('Search guests'),
        placeholder: t('Search by name, phone or e-mail'),
    });
    const grid = createDataGrid<IGuest>({
        emptyText: t('No guest found'),
        onOpen,
        onPage,
        onSort,
        onDone: () => input.focus(),
        columns: [
            {
                title: t('Name'),
                render: (row): string => localized(row.name),
                sort: {
                    value: (row): string => localized(row.name),
                    fields: locale === 'th' ? ['name_th', 'name_en'] : ['name_en', 'name_th'],
                },
            },
            { title: t('Phone'), render: (row): string => row.phone },
            {
                title: t('E-mail'),
                render: (row): string => row.email ?? '',
                sort: { value: (row): string => row.email ?? '', fields: ['email'] },
            },
        ],
    });
    connectSearch(input, grid, onFilter, onSearchKey);

    return {
        el: h(
            'div',
            { class: 'list-page' },
            h('h1', { class: 'sr-only' }, t('Guests')),
            h(
                'div',
                { class: 'toolbar' },
                input,
                canAdd
                    ? h(
                          'button',
                          { type: 'button', class: 'btn btn--primary', onclick: onAdd },
                          t('New guest'),
                          h('kbd', {}, KEYS.add),
                      )
                    : null,
            ),
            grid.el,
        ),
        grid,
        get keyword(): string {
            return input.value;
        },
        focus: () => input.focus(),
        show: (rows, shown) => grid.setRows(rows, shown),
    };
}
