/** What the list reads for one question: a page of stays, and the guests and rooms it names. */
import { localized, type IReadOptions } from '@dekui/desktop-shell';

import type { IListQuery } from '../../../../shared/domain/interfaces/list-query.interface.ts';
import { STATUS_LABELS } from '../domain/constants/status.constants.ts';
import type { IStayMatch } from '../domain/interfaces/stay-match.interface.ts';
import type { IReservation } from '../domain/models/reservation.model.ts';
import { nightsOf } from '../domain/usecases/occupancy.usecase.ts';
import type { IReservationRow } from '../view/interfaces/reservation-row.interface.ts';
import type { IStayData } from './interfaces/stay-data.interface.ts';
import type { IStayPageScope } from './interfaces/stay-page-scope.interface.ts';
import type { IStayPageServices } from './interfaces/stay-page-services.interface.ts';
import type { IStayPage } from './interfaces/stay-page.interface.ts';

export const byId = <Item extends { id: string }>(items: Item[]): Map<string, Item> =>
    new Map(items.map((item) => [item.id, item]));

function toRow(stay: IReservation, { guests, rooms }: IStayData): IReservationRow {
    return {
        id: stay.id,
        guest: localized(guests.get(stay.guest_id)?.name),
        room: rooms.get(stay.room_id)?.number ?? '?',
        arrival_date: stay.arrival_date,
        departure_date: stay.departure_date,
        nights: nightsOf(stay),
        status: STATUS_LABELS[stay.status],
    };
}

export async function readStayPage(
    { page, limit, sort, search }: IListQuery,
    { view, today, guest, room }: IStayPageScope,
    { reservations, guests, rooms }: IStayPageServices,
    options: IReadOptions = {},
): Promise<IStayPage> {
    const needle = search.trim().toLowerCase();
    // The rooms are those of the house; the guests grow with time, so the server is asked.
    const [allRooms, named] = await Promise.all([
        rooms.findAll(options),
        needle === '' ? null : guests.findByName(needle, options),
    ]);
    const match: IStayMatch | null =
        named === null
            ? null
            : {
                  guestIds: named.rows.map(({ id }) => id),
                  roomIds: allRooms
                      .filter(({ number }) => number.toLowerCase().includes(needle))
                      .map(({ id }) => id),
              };
    const query = { page, limit, sort, view, today, match };
    const readStays = (): ReturnType<IStayPageServices['reservations']['findListPage']> => {
        if (guest !== undefined) return reservations.findListPageOfGuest(guest, query, options);
        if (room !== undefined) return reservations.findListPageOfRoom(room, query, options);
        return reservations.findListPage(query, options);
    };
    const { rows: stays, pagination } = await readStays();
    const guestIds = stays.map(({ guest_id }) => guest_id);
    // The guest the page is for is named in its title, with or without a stay.
    const shownGuests = await guests.findNamesByIds(
        guest === undefined ? guestIds : [guest, ...guestIds],
        options,
    );
    const data = { stays, guests: byId(shownGuests), rooms: byId(allRooms) };
    return {
        rows: stays.map((stay) => toRow(stay, data)),
        pagination,
        data,
        isCut: named !== null && named.pagination.total > named.rows.length,
    };
}
