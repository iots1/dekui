/** /reservations */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

import type { IReservationDraft } from '../domain/interfaces/reservation-draft.interface.ts';
import type { IReservation } from '../domain/interfaces/reservation.interface.ts';
import type { ReservationStatus } from '../domain/types/reservation-status.type.ts';

export class ReservationService {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<IReservation[]> {
        return this.#api.findAll<IReservation>('/reservations');
    }

    create(draft: IReservationDraft): Promise<IReservation> {
        return this.#api.create<IReservation>('/reservations', draft);
    }

    reschedule(
        id: string,
        { room_id, arrival_date, departure_date }: IReservation,
    ): Promise<IReservation> {
        const path = `/reservations/${encodeURIComponent(id)}`;
        const place = { room_id, arrival_date, departure_date };
        return this.#api.update<IReservation>(path, place);
    }

    setStatus(id: string, status: ReservationStatus): Promise<IReservation> {
        const path = `/reservations/${encodeURIComponent(id)}`;
        return this.#api.update<IReservation>(path, { status });
    }
}
