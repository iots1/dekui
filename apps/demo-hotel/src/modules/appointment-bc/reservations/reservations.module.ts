/** Reservations: booking, check-in and check-out. */
import {
    formatDate,
    joinFacts,
    localized,
    todayIso,
    type IApp,
    type IAppModule,
    type IDashboard,
    type ISearchResult,
} from '@dekui/desktop-shell';

import type { IRoom } from '../../property-bc/rooms/domain/interfaces/room.interface.ts';
import { ReservationService } from './api/reservation.service.ts';
import { DASHBOARD_ARRIVALS } from './constants/dashboard.constants.ts';
import { RESERVATIONS_ROUTES } from './domain/constants/routes.constants.ts';
import { STATUS_LABELS } from './domain/constants/status.constants.ts';
import type { IReservation } from './domain/interfaces/reservation.interface.ts';
import { staysOf } from './domain/reservation.model.ts';
import type { IReservationsNeeds } from './interfaces/reservations-needs.interface.ts';
import type { IReservationsServices } from './interfaces/reservations-services.interface.ts';
import { t } from './reservations.text.ts';

declare module '@dekui/desktop-shell' {
    interface Services extends IReservationsServices, IReservationsNeeds {}
}

async function results(stays: IReservation[], rooms: IRoom[], app: IApp): Promise<ISearchResult[]> {
    const guests = await app.services.guests.findByIds(stays.map(({ guest_id }) => guest_id));
    return stays.map((stay) => {
        const guest = localized(guests.find(({ id }) => id === stay.guest_id)?.name);
        const room = rooms.find(({ id }) => id === stay.room_id)?.number ?? '?';
        return {
            title: t('{guest} · room {room}', { guest, room }),
            detail: joinFacts([formatDate(stay.arrival_date), STATUS_LABELS[stay.status]]),
            run: () => app.workspace.open(RESERVATIONS_ROUTES.guest, { guest: stay.guest_id }),
        };
    });
}

async function dashboard(app: IApp): Promise<IDashboard> {
    const today = todayIso();
    const [arrivals, inHouse, rooms] = await Promise.all([
        app.services.reservations.findArrivals(today, DASHBOARD_ARRIVALS),
        app.services.reservations.findInHouse(),
        app.services.rooms.findAll(),
    ]);
    const taken = new Set(inHouse.map(({ room_id }) => room_id));
    return {
        stats: [
            { label: t('Arrivals'), value: arrivals.pagination.total },
            { label: t('In house'), value: taken.size },
            { label: t('Departures'), value: staysOf(inHouse, 'departures', today).length },
            {
                label: t('Ready rooms'),
                value: rooms.filter((room) => room.status === 'READY' && !taken.has(room.id))
                    .length,
            },
        ],
        lists: [
            {
                id: 'arrivals',
                title: t('Arriving today'),
                empty: t('Nobody else is due'),
                items: await results(arrivals.rows, rooms, app),
            },
        ],
    };
}

const reservations: IAppModule = {
    id: 'reservations',
    services: (deps): IReservationsServices => ({ reservations: new ReservationService(deps) }),
    routes: [
        {
            name: RESERVATIONS_ROUTES.calendar,
            path: 'room-calendar',
            title: t('Room calendar'),
            create: async (ctx) =>
                (
                    await import('./presenter/room-calendar.presenter.ts')
                ).createRoomCalendarPresenter(ctx),
        },
        {
            name: RESERVATIONS_ROUTES.list,
            path: 'reservations',
            title: t('Reservations'),
            create: async (ctx) =>
                (await import('./presenter/reservations.presenter.ts')).createReservationsPresenter(
                    ctx,
                ),
        },
        {
            name: RESERVATIONS_ROUTES.guest,
            path: 'guests/:guest/reservations',
            title: t('Reservations'),
            create: async (ctx) =>
                (await import('./presenter/reservations.presenter.ts')).createReservationsPresenter(
                    ctx,
                ),
        },
        {
            name: RESERVATIONS_ROUTES.room,
            path: 'rooms/:room/reservations',
            title: t('Reservations'),
            create: async (ctx) =>
                (await import('./presenter/reservations.presenter.ts')).createReservationsPresenter(
                    ctx,
                ),
        },
    ],
    commands: (app) => [
        {
            id: RESERVATIONS_ROUTES.calendar,
            title: t('Room calendar'),
            run: () => app.workspace.open(RESERVATIONS_ROUTES.calendar),
        },
        {
            id: RESERVATIONS_ROUTES.list,
            title: t('Reservations'),
            run: () => app.workspace.open(RESERVATIONS_ROUTES.list),
        },
    ],
    launcher: [
        {
            icon: 'template',
            mark: 'Rc',
            title: t('Room calendar'),
            detail: t('Free nights, moves and longer stays'),
            command: RESERVATIONS_ROUTES.calendar,
        },
        {
            icon: 'calendar',
            mark: 'Re',
            title: t('Reservations'),
            detail: t('Book, check in, check out'),
            command: RESERVATIONS_ROUTES.list,
        },
    ],
    dashboard,
};

export default reservations;
