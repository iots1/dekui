import { createDataGrid, formatDate, h, type DataGrid } from '@dekui/desktop-shell';

import { t } from '../contracts.text.ts';

/** A contract with the names a person reads, made by the presenter. */
export interface ContractRow {
    id: string;
    contract_number: string;
    who: string;
    room: string;
    start_date: string;
    months: number;
    monthly_rent: number;
    status: string;
}

export interface ContractsView {
    el: HTMLElement;
    grid: DataGrid<ContractRow>;
    readonly keyword: string;
    focus: () => void;
    show: (rows: ContractRow[], options?: { reset?: boolean }) => void;
}

interface ContractsViewOptions {
    onFilter: () => void;
    onOpen: (row: ContractRow) => void;
    onAdd: () => void;
}

export function createContractsView({
    onFilter,
    onOpen,
    onAdd,
}: ContractsViewOptions): ContractsView {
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
        value: (row: ContractRow) => string,
    ): {
        title: string;
        render: (row: ContractRow) => string;
        sort: { value: (row: ContractRow) => string };
    } => ({ title, render: value, sort: { value } });
    const grid = createDataGrid<ContractRow>({
        emptyText: t('No contract yet'),
        onOpen,
        onDone: () => input.focus(),
        columns: [
            text(t('Number'), (row) => row.contract_number),
            text(t('Tenant'), (row) => row.who),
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
            { class: 'list-page', 'data-page': 'contracts' },
            h('h1', { class: 'sr-only' }, t('Rental contracts')),
            h(
                'div',
                { class: 'toolbar' },
                input,
                h(
                    'button',
                    { type: 'button', class: 'btn btn--primary', onclick: onAdd },
                    t('New contract'),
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
