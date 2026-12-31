import { createDataGrid, formatDate, h } from '@dekui/desktop-shell';

import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { connectSearch } from '../../../../shared/view/search-box.util.ts';
import { t } from '../contracts.text.ts';
import type { IContractRow } from './interfaces/contract-row.interface.ts';
import type { IContractsViewOptions } from './interfaces/contracts-view-options.interface.ts';
import type { IContractsView } from './interfaces/contracts-view.interface.ts';

export function createContractsView({
    canAdd,
    onFilter,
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
    const text = (
        title: string,
        value: (row: IContractRow) => string,
    ): {
        title: string;
        render: (row: IContractRow) => string;
        sort: { value: (row: IContractRow) => string };
    } => ({ title, render: value, sort: { value } });
    const grid = createDataGrid<IContractRow>({
        emptyText: t('No contract yet'),
        onOpen,
        onDone: () => input.focus(),
        columns: [
            text(t('Number'), (row) => row.contract_number),
            text(t('Tenant'), (row) => row.tenant),
            text(t('Room'), (row) => row.room),
            {
                title: t('Starts'),
                render: (row): string => formatDate(row.start_date),
                sort: { value: (row): string => row.start_date },
            },
            {
                title: t('Months'),
                render: (row): number => row.months,
                sort: { value: (row): number => row.months },
            },
            {
                title: t('Rent'),
                render: (row): string => row.monthly_rent.toLocaleString('en-US'),
                sort: { value: (row): number => row.monthly_rent },
            },
            text(t('Status'), (row) => row.status),
        ],
    });
    connectSearch(input, grid, onFilter);

    return {
        el: h(
            'div',
            { class: 'list-page', 'data-page': 'contracts' },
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
        show: (rows, options) => grid.setRows(rows, options),
    };
}
