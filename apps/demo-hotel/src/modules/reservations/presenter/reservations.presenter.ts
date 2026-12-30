import {
    localized,
    messageOf,
    openMenu,
    todayIso,
    type MenuItem,
    type Page,
    type PageContext,
} from '@dekui/desktop-shell';

import {
    nightsOf,
    STATUS_LABELS,
    staysOf,
    type Reservation,
    type StayView,
} from '../domain/reservation.model.ts';
import type { BookingRequest } from '../domain/stay.usecase.ts';
import { t } from '../reservations.text.ts';
import { createReservationsView, type ReservationRow } from '../view/reservations.view.ts';
import { createStayActions, readStayData, type StayData } from './stay-actions.presenter.ts';

export function createReservationsPresenter(ctx: PageContext): Page {
    // Opened for one guest or one room, the list starts with everything about them.
    const { guest: ofGuest, room: ofRoom } = ctx.params;
    const isNarrowed = ofGuest !== undefined || ofRoom !== undefined;
    const start: StayView = isNarrowed ? 'all' : 'arrivals';
    let data: StayData | null = null;

    const view = createReservationsView({
        filter: start,
        onFilter: () => render({ reset: true }),
        onOpen: (row) => openActions(row),
        onAdd: () => void add(),
    });

    function toRow(stay: Reservation, { guests: who, rooms: where }: StayData): ReservationRow {
        return {
            id: stay.id,
            guest: localized(who.get(stay.guest_id)?.name),
            room: where.get(stay.room_id)?.number ?? '?',
            arrival_date: stay.arrival_date,
            departure_date: stay.departure_date,
            nights: nightsOf(stay),
            status: STATUS_LABELS[stay.status],
        };
    }

    function render(options?: { reset?: boolean }): void {
        const known = data;
        if (known === null) return;
        const needle = view.keyword.trim().toLowerCase();
        const rows = staysOf(known.stays, view.filter, todayIso())
            .filter((s) => ofGuest === undefined || s.guest_id === ofGuest)
            .filter((s) => ofRoom === undefined || s.room_id === ofRoom)
            .sort((a, b) => a.arrival_date.localeCompare(b.arrival_date))
            .map((stay) => toRow(stay, known))
            .filter((row) => `${row.guest}\n${row.room}`.toLowerCase().includes(needle));
        view.show(rows, options);
    }

    async function load(): Promise<void> {
        view.grid.showLoading();
        try {
            data = await readStayData(ctx);
            const who = ofGuest === undefined ? undefined : data.guests.get(ofGuest);
            const number = ofRoom === undefined ? undefined : data.rooms.get(ofRoom)?.number;
            if (who !== undefined) {
                ctx.setTitle(t('Reservations of {name}', { name: localized(who.name) }));
            }
            if (number !== undefined) {
                ctx.setTitle(t('Reservations of room {room}', { room: number }));
            }
            render();
        } catch (error) {
            const message = messageOf(error);
            if (!view.grid.showLoadError(message, () => void load())) ctx.toast(message, 'error');
        }
    }

    const actions = createStayActions(ctx, { data: () => data, reload: load });
    const stayOf = (row: ReservationRow | null): Reservation | undefined =>
        data?.stays.find((stay) => stay.id === row?.id);

    function openActions(row: ReservationRow): void {
        const stay = stayOf(row);
        const items: MenuItem[] = [];
        if (stay?.status === 'BOOKED') {
            items.push({ title: t('Check in'), run: () => actions.checkIn(row.id) });
            items.push({ title: t('Cancel reservation'), run: () => actions.cancel(row.id) });
        }
        if (stay?.status === 'CHECKED_IN') {
            items.push({ title: t('Check out'), run: () => actions.checkOut(row.id) });
        }
        if (items.length === 0) {
            ctx.toast(t('This stay is {status}', { status: row.status.toLowerCase() }));
            return;
        }
        const title = t('{guest}, room {room}', { guest: row.guest, room: row.room });
        void openMenu({ title, items });
    }

    function add(): Promise<void> {
        const request: Partial<BookingRequest> = {};
        if (ofGuest !== undefined) request.guest_id = ofGuest;
        if (ofRoom !== undefined) request.room_id = ofRoom;
        return actions.book(request);
    }

    const current = (): ReservationRow | null => view.grid.current;

    return {
        el: view.el,
        keymap: [
            { keys: ['Alt+A', 'Enter'], label: t('New reservation'), run: add },
            { keys: ['Alt+I'], label: t('Check in'), run: () => actions.checkIn(current()?.id) },
            { keys: ['Alt+U'], label: t('Check out'), run: () => actions.checkOut(current()?.id) },
            { keys: ['Alt+X'], label: t('Cancel stay'), run: () => actions.cancel(current()?.id) },
            { keys: ['Alt+V'], label: t('Change view'), run: view.focusFilter },
            { keys: ['Alt+R'], label: t('Sort'), run: view.grid.openSortMenu },
            { keys: ['PageDown'], label: t('Next page'), run: (): void => view.grid.turn(1) },
            { keys: ['PageUp'], label: t('Previous page'), run: (): void => view.grid.turn(-1) },
            { keys: ['Escape'], label: t('Close'), run: () => ctx.workspace.close(ctx.win) },
        ],
        focusDefault: view.focus,
        onActivate: load,
    };
}
