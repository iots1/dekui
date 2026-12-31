/** /guests */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

import { isGuest } from '../domain/guest.model.ts';
import type { IGuestDraft } from '../domain/interfaces/guest-draft.interface.ts';
import type { IGuest } from '../domain/interfaces/guest.interface.ts';
import { GUESTS_PATH } from './constants/guests-path.constants.ts';

export class GuestService {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<IGuest[]> {
        return this.#api.findAll(GUESTS_PATH, isGuest);
    }

    save(draft: IGuestDraft, id?: string): Promise<IGuest> {
        return id === undefined
            ? this.#api.create(GUESTS_PATH, isGuest, draft)
            : this.#api.update(`${GUESTS_PATH}/${encodeURIComponent(id)}`, isGuest, draft);
    }

    remove(id: string): Promise<void> {
        return this.#api.remove(`${GUESTS_PATH}/${encodeURIComponent(id)}`);
    }
}
