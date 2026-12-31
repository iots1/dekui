import { createDataGrid, formatDate, h, locale, LOCALE_TAGS } from '@dekui/desktop-shell';

import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { connectSearch } from '../../../../shared/view/search-box.util.ts';
import { t } from '../contracts.text.ts';
import type { IContractRow } from './interfaces/contract-row.interface.ts';
import type { IContractsViewOptions } from './interfaces/contracts-view-options.interface.ts';
import type { IContractsView } from './interfaces/contracts-view.interface.ts';

export function createContractsView({
    canAdd,
    onFilter,
    onPage,
    onSort,
    onSearchKey,
    onOpen,
    onAdd,
}: IContractsViewOptions): IContractsView {
    const input = h('input', {
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        class: 'toolbar__search',
        'aria-label': t('Search'),
        placeholder: t('Search by number, tenant or room'),
    });
    const grid = createDataGrid<IContractRow>({
        emptyText: t('No contract yet'),
        onOpen,
        onPage,
        onSort,
        onDone: () => input.focus(),
        // The server cannot order contracts by the name of a tenant or the number of a room.
        columns: [
            {
                title: t('Number'),
                render: (row): string => row.contract_number,
                sort: { value: (row): string => row.contract_number, fields: ['contract_number'] },
            },
            { title: t('Tenant'), render: (row): string => row.tenant },
            { title: t('Room'), render: (row): string => row.room },
            {
                title: t('Starts'),
                render: (row): string => formatDate(row.start_date),
                sort: { value: (row): string => row.start_date, fields: ['start_date'] },
            },
            {
                title: t('Months'),
                render: (row): number => row.months,
                sort: { value: (row): number => row.months, fields: ['months'] },
            },
            {
                title: t('Rent'),
                render: (row): string => row.monthly_rent.toLocaleString(LOCALE_TAGS[locale]),
                sort: { value: (row): number => row.monthly_rent, fields: ['monthly_rent'] },
            },
            {
                title: t('Status'),
                render: (row): string => row.status,
                sort: { value: (row): string => row.status, fields: ['status'] },
            },
        ],
    });
    connectSearch(input, grid, onFilter, onSearchKey);

    return {
        el: h(
            'div',
            { class: 'list-page' },
            h('h1', { class: 'sr-only' }, t('Rental contracts')),
            h(
                'div',
                { class: 'toolbar' },
                input,
                canAdd
                    ? h(
                          'button',
                          { type: 'button', class: 'btn btn--primary', onclick: onAdd },
                          t('New contract'),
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
