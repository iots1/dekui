/** /guests */
import type { ApiClient, ServiceDeps } from '@dekui/desktop-shell';

import type { Guest, GuestDraft } from '../domain/guest.model.ts';

export class GuestService {
    readonly #api: ApiClient;

    constructor({ api }: ServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<Guest[]> {
        return this.#api.findAll<Guest>('/guests');
    }

    save(draft: GuestDraft, id?: string): Promise<Guest> {
        return id === undefined
            ? this.#api.create<Guest>('/guests', draft)
            : this.#api.update<Guest>(`/guests/${encodeURIComponent(id)}`, draft);
    }

    remove(id: string): Promise<void> {
        return this.#api.remove(`/guests/${encodeURIComponent(id)}`);
    }
}
