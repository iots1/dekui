/** /reservations */
import type { ApiClient, IPagedRows, IReadOptions, IServiceDeps } from '@dekui/desktop-shell';

import { STAY_ACTIONS } from '../../domain/constants/actions.constants.ts';
import { HOLDING_STATUSES } from '../../domain/constants/status.constants.ts';
import type { IReservationDraft } from '../../domain/interfaces/reservation-draft.interface.ts';
import type { IStayListQuery } from '../../domain/interfaces/stay-list-query.interface.ts';
import { isReservation, type IReservation } from '../../domain/models/reservation.model.ts';
import type { ReservationStatus } from '../../domain/types/reservation-status.type.ts';
import type { StayView } from '../../domain/types/stay-view.type.ts';
import { NO_ROW } from '../constants/no-row.constants.ts';
import { RESERVATIONS_PATH } from '../constants/reservations-path.constants.ts';
import type { IReservationStatusDTO } from '../dto/reservation-status.dto.ts';
import type { IStayPlaceDTO } from '../dto/stay-place.dto.ts';

/** What the server is asked for a view: the same stays that `staysOf` keeps of those read. */
function viewFilters(view: StayView, today: string): string[] {
    const filters: Record<StayView, string[]> = {
        arrivals: ['status||$eq||BOOKED', `arrival_date||$lte||${today}`],
        'in-house': ['status||$eq||CHECKED_IN'],
        departures: ['status||$eq||CHECKED_IN', `departure_date||$lte||${today}`],
        all: [],
    };
    return filters[view];
}

/** A filter that holds for one of these ids, or none at all for no id. */
const oneOf = (column: string, ids: string[]): string[] =>
    ids.length === 0
        ? []
        : [`${column}||$in||${ids.map((id) => encodeURIComponent(id)).join(',')}`];

export class ReservationRepository {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    #findWhere(...filter: string[]): Promise<IReservation[]> {
        return this.#api.findAll(RESERVATIONS_PATH, isReservation, { filter });
    }

    findAll(): Promise<IReservation[]> {
        return this.#api.findAll(RESERVATIONS_PATH, isReservation);
    }

    #findPage(
        { page, limit, sort, view, today, match }: IStayListQuery,
        options: IReadOptions,
        ...narrowed: string[]
    ): Promise<IPagedRows<IReservation>> {
        const filter = [...viewFilters(view, today), ...narrowed];
        const or =
            match === null
                ? []
                : [...oneOf('guest_id', match.guestIds), ...oneOf('room_id', match.roomIds)];
        // Nothing is named so: with no filter for it, the server would answer every stay.
        if (match !== null && or.length === 0) filter.push(NO_ROW);
        // Stays that are alike in the order asked for stay in the order of arrival.
        const ordered = sort === undefined ? 'arrival_date:asc' : `${sort},arrival_date:asc`;
        const query = { page, limit, filter, or, sort: ordered };
        return this.#api.findPage(RESERVATIONS_PATH, isReservation, query, options);
    }

    /** One page of the list, by arrival unless another order is asked for. */
    findListPage(
        query: IStayListQuery,
        options: IReadOptions = {},
    ): Promise<IPagedRows<IReservation>> {
        return this.#findPage(query, options);
    }

    findListPageOfGuest(
        guestId: string,
        query: IStayListQuery,
        options: IReadOptions = {},
    ): Promise<IPagedRows<IReservation>> {
        return this.#findPage(query, options, `guest_id||$eq||${encodeURIComponent(guestId)}`);
    }

    findListPageOfRoom(
        roomId: string,
        query: IStayListQuery,
        options: IReadOptions = {},
    ): Promise<IPagedRows<IReservation>> {
        return this.#findPage(query, options, `room_id||$eq||${encodeURIComponent(roomId)}`);
    }

    /** The stay, or undefined when there is none any more. */
    async findById(id: string): Promise<IReservation | undefined> {
        const [stay] = await this.#findWhere(`id||$eq||${encodeURIComponent(id)}`);
        return stay;
    }

    findOfGuest(guestId: string): Promise<IReservation[]> {
        return this.#findWhere(`guest_id||$eq||${encodeURIComponent(guestId)}`);
    }

    /** The stays with a night on the days `[from, to)`. A cancelled one has none. */
    findOverlapping(from: string, to: string): Promise<IReservation[]> {
        return this.#findWhere(
            `arrival_date||$lt||${to}`,
            `departure_date||$gt||${from}`,
            'status||$ne||CANCELLED',
        );
    }

    /** The stays that still keep a room, on whichever nights. */
    findHolding(): Promise<IReservation[]> {
        return this.#findWhere(`status||$in||${HOLDING_STATUSES.join(',')}`);
    }

    findHoldingRoom(roomId: string): Promise<IReservation[]> {
        return this.#findWhere(
            `room_id||$eq||${encodeURIComponent(roomId)}`,
            `status||$in||${HOLDING_STATUSES.join(',')}`,
        );
    }

    /** Who is in, those past their departure day included. */
    findInHouse(): Promise<IReservation[]> {
        return this.#findWhere('status||$eq||CHECKED_IN');
    }

    /** Booked for tonight and not in yet: not a guest whose last night has passed. */
    findDue(today: string): Promise<IReservation[]> {
        return this.#findWhere(
            'status||$eq||BOOKED',
            `arrival_date||$lte||${today}`,
            `departure_date||$gt||${today}`,
        );
    }

    /** Booked and not in yet, late ones included: the first of them, and how many there are. */
    findArrivals(today: string, limit: number): Promise<IPagedRows<IReservation>> {
        return this.#api.findPage(RESERVATIONS_PATH, isReservation, {
            filter: viewFilters('arrivals', today),
            limit,
        });
    }

    create(draft: IReservationDraft): Promise<IReservation> {
        return this.#api.create(RESERVATIONS_PATH, isReservation, draft);
    }

    reschedule(
        id: string,
        { room_id, arrival_date, departure_date }: IReservation,
    ): Promise<IReservation> {
        const path = `${RESERVATIONS_PATH}/${encodeURIComponent(id)}`;
        const dto: IStayPlaceDTO = { room_id, arrival_date, departure_date };
        return this.#api.update(path, isReservation, dto);
    }

    /** The server asks the rule again, of the stay and the room as they are now. */
    checkIn(id: string): Promise<IReservation> {
        const stay = `${RESERVATIONS_PATH}/${encodeURIComponent(id)}`;
        return this.#api.act(`${stay}/${STAY_ACTIONS.checkIn}`, isReservation);
    }

    /** Checks the stay out and leaves its room for cleaning: one request. */
    checkOut(id: string): Promise<IReservation> {
        const stay = `${RESERVATIONS_PATH}/${encodeURIComponent(id)}`;
        return this.#api.act(`${stay}/${STAY_ACTIONS.checkOut}`, isReservation);
    }

    setStatus(id: string, status: ReservationStatus): Promise<IReservation> {
        const path = `${RESERVATIONS_PATH}/${encodeURIComponent(id)}`;
        const dto: IReservationStatusDTO = { status };
        return this.#api.update(path, isReservation, dto);
    }
}
