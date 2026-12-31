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
import { createPagedList } from '../../../../shared/presenter/paged-list.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { RESERVATIONS_PERMISSIONS } from '../domain/constants/permissions.constants.ts';
import type { IBookingRequest } from '../domain/interfaces/booking-request.interface.ts';
import type { IReservation } from '../domain/interfaces/reservation.interface.ts';
import type { StayView } from '../domain/types/stay-view.type.ts';
import { t } from '../reservations.text.ts';
import { createReservationsView } from '../view/index.view.ts';
import type { IReservationRow } from '../view/interfaces/reservation-row.interface.ts';
import type { IStayData } from './interfaces/stay-data.interface.ts';
import { offeredStayActions } from './offered-stay-actions.util.ts';
import { createStayActions } from './stay-actions.presenter.ts';
import { readStayPage } from './stay-page.util.ts';
import type { StayAction } from './types/stay-action.type.ts';

export function createReservationsPresenter(ctx: IPageContext): IPage {
    // Opened for one guest or one room, the list starts with everything about them.
    const { guest: guestId, room: roomId } = ctx.params;
    const isNarrowed = guestId !== undefined || roomId !== undefined;
    const start: StayView = isNarrowed ? 'all' : 'arrivals';
    let data: IStayData | null = null;

    const canAdd = ctx.isAllowed(RESERVATIONS_PERMISSIONS.create);
    const view = createReservationsView({
        canAdd,
        filter: start,
        onFilter: () => list.search(),
        onPage: (page) => list.turn(page),
        onSort: () => list.resort(),
        onSearchKey: (event) => list.hold(event),
        onOpen: (row) => openActions(row),
        onAdd: () => void add(),
    });

    function nameTheNarrowing({ guests, rooms }: IStayData): void {
        const guest = guestId === undefined ? undefined : guests.get(guestId);
        const room = roomId === undefined ? undefined : rooms.get(roomId);
        if (guest !== undefined) {
            ctx.setTitle(t('Reservations of {name}', { name: localized(guest.name) }));
        }
        if (room !== undefined) {
            ctx.setTitle(t('Reservations of room {room}', { room: room.number }));
        }
    }

    const list = createPagedList({
        grid: view.grid,
        keyword: () => view.keyword,
        read: (query) => {
            const scope = { view: view.filter, today: todayIso(), guest: guestId, room: roomId };
            return readStayPage(query, scope, ctx.services);
        },
        show: ({ rows, pagination, data: shownData, isCut }, shouldReset) => {
            data = shownData;
            nameTheNarrowing(shownData);
            view.show(rows, { meta: pagination, shouldReset });
            if (isCut && shouldReset) ctx.toast(t('Too many guests match: type more of the name'));
        },
        onError: (error) => showLoadError(ctx, view.grid, error, list.reload),
        onNothing: () => {
            if (canAdd) void add();
        },
    });

    const actions = createStayActions(ctx, { data: () => data, reload: list.reload });
    const stayOf = (row: IReservationRow | null): IReservation | undefined =>
        data?.stays.find((stay) => stay.id === row?.id);

    function openActions(row: IReservationRow): void {
        const stay = stayOf(row);
        // Nights and rooms are changed on the room calendar, not from this list.
        const itemsByAction: Partial<Record<StayAction, IMenuItem>> = {
            'check-in': { title: t('Check in'), run: () => actions.checkIn(row.id) },
            'check-out': { title: t('Check out'), run: () => actions.checkOut(row.id) },
            cancel: { title: t('Cancel reservation'), run: () => actions.cancel(row.id) },
        };
        const offered = stay === undefined ? [] : offeredStayActions(stay.status, ctx.isAllowed);
        const items = offered.flatMap((action) => itemsByAction[action] ?? []);
        if (items.length === 0) {
            ctx.toast(t('This stay is {status}', { status: row.status.toLowerCase() }));
            return;
        }
        const title = t('{guest}, room {room}', { guest: row.guest, room: row.room });
        void openMenu({ title, items });
    }

    function add(): Promise<void> {
        const request: Partial<IBookingRequest> = {};
        if (guestId !== undefined) request.guest_id = guestId;
        if (roomId !== undefined) request.room_id = roomId;
        return actions.book(request);
    }

    const current = (): IReservationRow | null => view.grid.current;

    return {
        el: view.el,
        keymap: [
            {
                keys: [KEYS.add, 'Enter'],
                label: t('New reservation'),
                permission: RESERVATIONS_PERMISSIONS.create,
                run: add,
            },
            {
                keys: [KEYS.checkIn],
                label: t('Check in'),
                permission: RESERVATIONS_PERMISSIONS.checkIn,
                run: (): void => {
                    list.whenShown(() => void actions.checkIn(current()?.id));
                },
            },
            {
                keys: [KEYS.checkOut],
                label: t('Check out'),
                permission: RESERVATIONS_PERMISSIONS.checkOut,
                run: (): void => {
                    list.whenShown(() => void actions.checkOut(current()?.id));
                },
            },
            {
                keys: ['Alt+X'],
                label: t('Cancel stay'),
                permission: RESERVATIONS_PERMISSIONS.cancel,
                run: (): void => {
                    list.whenShown(() => void actions.cancel(current()?.id));
                },
            },
            { keys: ['Alt+V'], label: t('Change view'), run: view.focusFilter },
            ...gridKeys(view.grid),
            closeKey(ctx),
        ],
        focusDefault: view.focus,
        onActivate: list.reload,
    };
}
