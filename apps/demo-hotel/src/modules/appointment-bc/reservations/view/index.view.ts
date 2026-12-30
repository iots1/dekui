import {
    createDataGrid,
    createSelect,
    formatDate,
    h,
    type Column,
    type DataGrid,
} from '@dekui/desktop-shell';

import type { StayView } from '../domain/reservation.model.ts';
import { t } from '../reservations.text.ts';

/** One line of the list, ready to be drawn. */
export interface ReservationRow {
    id: string;
    guest: string;
    room: string;
    arrival_date: string;
    departure_date: string;
    nights: number;
    status: string;
}

export interface ReservationsView {
    el: HTMLElement;
    grid: DataGrid<ReservationRow>;
    readonly keyword: string;
    readonly filter: StayView;
    focus: () => void;
    focusFilter: () => void;
    show: (rows: ReservationRow[], options?: { reset?: boolean }) => void;
}

interface ReservationsViewOptions {
    filter: StayView;
    onFilter: () => void;
    onOpen: (row: ReservationRow) => void;
    onAdd: () => void;
}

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
}: ReservationsViewOptions): ReservationsView {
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
    ): Column<ReservationRow> => ({
        title,
        render: (row: ReservationRow): string => formatDate(row[field]),
        sort: { value: (row: ReservationRow): string => row[field] },
    });
    const grid = createDataGrid<ReservationRow>({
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
                    h('kbd', {}, 'Alt+A'),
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
