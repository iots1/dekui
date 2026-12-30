/** /guests */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

import type { IGuestDraft } from '../domain/interfaces/guest-draft.interface.ts';
import type { IGuest } from '../domain/interfaces/guest.interface.ts';
import { GUESTS_PATH } from './constants/guests-path.constants.ts';

export class GuestService {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<IGuest[]> {
        return this.#api.findAll<IGuest>(GUESTS_PATH);
    }

    save(draft: IGuestDraft, id?: string): Promise<IGuest> {
        return id === undefined
            ? this.#api.create<IGuest>(GUESTS_PATH, draft)
            : this.#api.update<IGuest>(`${GUESTS_PATH}/${encodeURIComponent(id)}`, draft);
    }

    remove(id: string): Promise<void> {
        return this.#api.remove(`${GUESTS_PATH}/${encodeURIComponent(id)}`);
    }
}
