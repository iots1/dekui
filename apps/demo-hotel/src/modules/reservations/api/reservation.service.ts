/** /reservations */
import type { ApiClient, ServiceDeps } from '@dekui/desktop-shell';

import type {
    Reservation,
    ReservationDraft,
    ReservationStatus,
} from '../domain/reservation.model.ts';

export class ReservationService {
    readonly #api: ApiClient;

    constructor({ api }: ServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<Reservation[]> {
        return this.#api.findAll<Reservation>('/reservations');
    }

    create(draft: ReservationDraft): Promise<Reservation> {
        return this.#api.create<Reservation>('/reservations', draft);
    }

    reschedule(
        id: string,
        { room_id, arrival_date, departure_date }: Reservation,
    ): Promise<Reservation> {
        const path = `/reservations/${encodeURIComponent(id)}`;
        const place = { room_id, arrival_date, departure_date };
        return this.#api.update<Reservation>(path, place);
    }

    setStatus(id: string, status: ReservationStatus): Promise<Reservation> {
        const path = `/reservations/${encodeURIComponent(id)}`;
        return this.#api.update<Reservation>(path, { status });
    }
}
