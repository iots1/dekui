/** Reservations: booking, check-in and check-out. */
import {
    formatDate,
    localized,
    todayIso,
    type IApp,
    type IAppModule,
    type IDashboard,
    type ISearchResult,
} from '@dekui/desktop-shell';

import { ReservationService } from './api/reservation.service.ts';
import type { IReservation } from './domain/interfaces/reservation.interface.ts';
import { STATUS_LABELS, staysOf } from './domain/reservation.model.ts';
import type { IReservationsServices } from './interfaces/reservations-services.interface.ts';
import { createCalendarPresenter } from './presenter/calendar.presenter.ts';
import { createReservationsPresenter } from './presenter/reservations.presenter.ts';
import { t } from './reservations.text.ts';

declare module '@dekui/desktop-shell' {
    interface Services extends IReservationsServices {}
}

async function results(stays: IReservation[], app: IApp): Promise<ISearchResult[]> {
    const [guests, rooms] = await Promise.all([
        app.services.guests.findAll(),
        app.services.rooms.findAll(),
    ]);
    return stays.map((stay) => {
        const guest = localized(guests.find((g) => g.id === stay.guest_id)?.name);
        const room = rooms.find((r) => r.id === stay.room_id)?.number ?? '?';
        return {
            title: t('{guest} · room {room}', { guest, room }),
            detail: `${formatDate(stay.arrival_date)} · ${STATUS_LABELS[stay.status]}`,
            run: () => app.workspace.open('reservations.guest', { guest: stay.guest_id }),
        };
    });
}

async function dashboard(app: IApp): Promise<IDashboard> {
    const [stays, rooms] = await Promise.all([
        app.services.reservations.findAll(),
        app.services.rooms.findAll(),
    ]);
    const today = todayIso();
    const arrivals = staysOf(stays, 'arrivals', today);
    const taken = new Set(staysOf(stays, 'in-house', today).map((s) => s.room_id));
    return {
        stats: [
            { label: t('Arrivals'), value: arrivals.length },
            { label: t('In house'), value: taken.size },
            { label: t('Departures'), value: staysOf(stays, 'departures', today).length },
            {
                label: t('Ready rooms'),
                value: rooms.filter((r) => r.status === 'READY' && !taken.has(r.id)).length,
            },
        ],
        lists: [
            {
                id: 'arrivals',
                title: t('Arriving today'),
                empty: t('Nobody else is due'),
                items: await results(arrivals.slice(0, 8), app),
            },
        ],
    };
}

const reservations: IAppModule = {
    id: 'reservations',
    services: (deps): IReservationsServices => ({ reservations: new ReservationService(deps) }),
    routes: [
        {
            name: 'reservations.calendar',
            path: 'room-calendar',
            title: t('Room calendar'),
            create: createCalendarPresenter,
        },
        {
            name: 'reservations.list',
            path: 'reservations',
            title: t('Reservations'),
            create: createReservationsPresenter,
        },
        {
            name: 'reservations.guest',
            path: 'guests/:guest/reservations',
            title: t('Reservations'),
            create: createReservationsPresenter,
        },
        {
            name: 'reservations.room',
            path: 'rooms/:room/reservations',
            title: t('Reservations'),
            create: createReservationsPresenter,
        },
    ],
    commands: (app) => [
        {
            id: 'reservations.calendar',
            title: t('Room calendar'),
            run: () => app.workspace.open('reservations.calendar'),
        },
        {
            id: 'reservations.list',
            title: t('Reservations'),
            run: () => app.workspace.open('reservations.list'),
        },
    ],
    launcher: [
        {
            icon: 'template',
            mark: 'Rc',
            title: t('Room calendar'),
            detail: t('Free nights, moves and longer stays'),
            command: 'reservations.calendar',
        },
        {
            icon: 'calendar',
            mark: 'Re',
            title: t('Reservations'),
            detail: t('Book, check in, check out'),
            command: 'reservations.list',
        },
    ],
    dashboard,
};

export default reservations;
