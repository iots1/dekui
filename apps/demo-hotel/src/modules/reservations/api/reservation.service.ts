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

    setStatus(id: string, status: ReservationStatus): Promise<Reservation> {
        const path = `/reservations/${encodeURIComponent(id)}`;
        return this.#api.update<Reservation>(path, { status });
    }
}
