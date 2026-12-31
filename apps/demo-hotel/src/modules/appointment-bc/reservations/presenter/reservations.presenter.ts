import {
    localized,
    openMenu,
    todayIso,
    type IMenuItem,
    type IPage,
    type IPageContext,
} from '@dekui/desktop-shell';

import { showLoadError } from '../../../../shared/presenter/page-data.util.ts';
import { closeKey, gridKeys } from '../../../../shared/presenter/page-keys.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { STATUS_LABELS } from '../domain/constants/status.constants.ts';
import type { IBookingRequest } from '../domain/interfaces/booking-request.interface.ts';
import type { IReservation } from '../domain/interfaces/reservation.interface.ts';
import { nightsOf, staysOf } from '../domain/reservation.model.ts';
import type { StayView } from '../domain/types/stay-view.type.ts';
import { t } from '../reservations.text.ts';
import { createReservationsView } from '../view/index.view.ts';
import type { IReservationRow } from '../view/interfaces/reservation-row.interface.ts';
import type { IStayData } from './interfaces/stay-data.interface.ts';
import { createStayActions, readStayData } from './stay-actions.presenter.ts';

export function createReservationsPresenter(ctx: IPageContext): IPage {
    // Opened for one guest or one room, the list starts with everything about them.
    const { guest: ofGuest, room: ofRoom } = ctx.params;
    const isNarrowed = ofGuest !== undefined || ofRoom !== undefined;
    const start: StayView = isNarrowed ? 'all' : 'arrivals';
    let data: IStayData | null = null;

    const view = createReservationsView({
        filter: start,
        onFilter: () => render({ shouldReset: true }),
        onOpen: (row) => openActions(row),
        onAdd: () => void add(),
    });

    function toRow(stay: IReservation, { guests: who, rooms: where }: IStayData): IReservationRow {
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

    function render(options?: { shouldReset?: boolean }): void {
        const known = data;
        if (known === null) return;
        const needle = view.keyword.trim().toLowerCase();
        const rows = staysOf(known.stays, view.filter, todayIso())
            .filter((stay) => ofGuest === undefined || stay.guest_id === ofGuest)
            .filter((stay) => ofRoom === undefined || stay.room_id === ofRoom)
            .sort((a, b) => a.arrival_date.localeCompare(b.arrival_date))
            .map((stay) => toRow(stay, known))
            .filter((row) => `${row.guest}\n${row.room}`.toLowerCase().includes(needle));
        view.show(rows, options);
    }

    async function load(): Promise<void> {
        view.grid.showLoading();
        try {
            data = await readStayData(ctx, { guest: ofGuest, room: ofRoom });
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
            showLoadError(ctx, view.grid, error, load);
        }
    }

    const actions = createStayActions(ctx, { data: () => data, reload: load });
    const stayOf = (row: IReservationRow | null): IReservation | undefined =>
        data?.stays.find((stay) => stay.id === row?.id);

    function openActions(row: IReservationRow): void {
        const stay = stayOf(row);
        const items: IMenuItem[] = [];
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
        const request: Partial<IBookingRequest> = {};
        if (ofGuest !== undefined) request.guest_id = ofGuest;
        if (ofRoom !== undefined) request.room_id = ofRoom;
        return actions.book(request);
    }

    const current = (): IReservationRow | null => view.grid.current;

    return {
        el: view.el,
        keymap: [
            { keys: [KEYS.add, 'Enter'], label: t('New reservation'), run: add },
            {
                keys: [KEYS.checkIn],
                label: t('Check in'),
                run: () => actions.checkIn(current()?.id),
            },
            {
                keys: [KEYS.checkOut],
                label: t('Check out'),
                run: () => actions.checkOut(current()?.id),
            },
            { keys: ['Alt+X'], label: t('Cancel stay'), run: () => actions.cancel(current()?.id) },
            { keys: ['Alt+V'], label: t('Change view'), run: view.focusFilter },
            ...gridKeys(view.grid),
            closeKey(ctx),
        ],
        focusDefault: view.focus,
        onActivate: load,
    };
}
