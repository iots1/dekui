/** /reservations */
import type { ApiClient, IPagedRows, IServiceDeps } from '@dekui/desktop-shell';

import { HOLDING_STATUSES } from '../domain/constants/status.constants.ts';
import type { IReservationDraft } from '../domain/interfaces/reservation-draft.interface.ts';
import type { IReservation } from '../domain/interfaces/reservation.interface.ts';
import { isReservation } from '../domain/reservation.model.ts';
import type { ReservationStatus } from '../domain/types/reservation-status.type.ts';
import { RESERVATIONS_PATH } from './constants/reservations-path.constants.ts';

export class ReservationService {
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

    /** The stay, or undefined when there is none any more. */
    async findById(id: string): Promise<IReservation | undefined> {
        const [stay] = await this.#findWhere(`id||$eq||${encodeURIComponent(id)}`);
        return stay;
    }

    findOfGuest(guestId: string): Promise<IReservation[]> {
        return this.#findWhere(`guest_id||$eq||${encodeURIComponent(guestId)}`);
    }

    findOfRoom(roomId: string): Promise<IReservation[]> {
        return this.#findWhere(`room_id||$eq||${encodeURIComponent(roomId)}`);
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
            filter: ['status||$eq||BOOKED', `arrival_date||$lte||${today}`],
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
        const place = { room_id, arrival_date, departure_date };
        return this.#api.update(path, isReservation, place);
    }

    setStatus(id: string, status: ReservationStatus): Promise<IReservation> {
        const path = `${RESERVATIONS_PATH}/${encodeURIComponent(id)}`;
        return this.#api.update(path, isReservation, { status });
    }
}
