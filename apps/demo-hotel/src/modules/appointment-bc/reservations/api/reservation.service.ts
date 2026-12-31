/** /reservations */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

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

    findAll(): Promise<IReservation[]> {
        return this.#api.findAll(RESERVATIONS_PATH, isReservation);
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
