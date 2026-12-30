import { createDataGrid, createSelect, formatDate, h, type IColumn } from '@dekui/desktop-shell';

import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { connectSearch } from '../../../../shared/view/search-box.util.ts';
import type { StayView } from '../domain/types/stay-view.type.ts';
import { t } from '../reservations.text.ts';
import type { IReservationRow } from './interfaces/reservation-row.interface.ts';
import type { IReservationsViewOptions } from './interfaces/reservations-view-options.interface.ts';
import type { IReservationsView } from './interfaces/reservations-view.interface.ts';

const FILTERS: { value: StayView; label: string }[] = [
    { value: 'arrivals', label: t('Arrivals today') },
    { value: 'in-house', label: t('In house') },
    { value: 'departures', label: t('Departures today') },
    { value: 'all', label: t('All reservations') },
];

export function createReservationsView({
    filter,
    onFilter,
    onOpen,
    onAdd,
}: IReservationsViewOptions): IReservationsView {
    const input = h('input', {
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        class: 'toolbar__search',
        'aria-label': t('Search reservations'),
        placeholder: t('Search by guest or room'),
    });
    const select = createSelect<StayView>({
        label: t('Which reservations'),
        options: FILTERS,
        value: filter,
        onChange: () => onFilter(),
        onDone: () => input.focus(),
    });
    const date = (
        title: string,
        field: 'arrival_date' | 'departure_date',
    ): IColumn<IReservationRow> => ({
        title,
        render: (row: IReservationRow): string => formatDate(row[field]),
        sort: { value: (row: IReservationRow): string => row[field] },
    });
    const grid = createDataGrid<IReservationRow>({
        emptyText: t('No reservation in this view'),
        onOpen,
        onDone: () => input.focus(),
        columns: [
            {
                title: t('Guest'),
                render: (row): string => row.guest,
                sort: { value: (row): string => row.guest },
            },
            {
                title: t('Room'),
                render: (row): string => row.room,
                sort: { value: (row): string => row.room },
            },
            date(t('Arrival'), 'arrival_date'),
            date(t('Departure'), 'departure_date'),
            { title: t('Nights'), className: 'num', render: (row): number => row.nights },
            { title: t('Status'), render: (row): string => row.status },
        ],
    });
    connectSearch(input, grid, onFilter);

    return {
        el: h(
            'div',
            { class: 'list-page' },
            h('h1', { class: 'sr-only' }, t('Reservations')),
            h(
                'div',
                { class: 'toolbar' },
                input,
                select.el,
                h(
                    'button',
                    { type: 'button', class: 'btn btn--primary', onclick: onAdd },
                    t('New reservation'),
                    h('kbd', {}, KEYS.add),
                ),
            ),
            grid.el,
        ),
        grid,
        get keyword(): string {
            return input.value;
        },
        get filter(): StayView {
            return select.get();
        },
        focus: () => input.focus(),
        focusFilter: () => select.el.focus(),
        show: (rows, options) => grid.setRows(rows, options),
    };
}
