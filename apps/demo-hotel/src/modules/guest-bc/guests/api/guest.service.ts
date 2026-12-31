/** /guests */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

import { isGuest, isPhoneKeyword, searchGuests } from '../domain/guest.model.ts';
import type { IGuestDraft } from '../domain/interfaces/guest-draft.interface.ts';
import type { IGuest } from '../domain/interfaces/guest.interface.ts';
import { GUESTS_PATH } from './constants/guests-path.constants.ts';
import { IDS_PER_REQUEST } from './constants/ids-per-request.constants.ts';
import { SEARCHED_COLUMNS } from './constants/searched-columns.constants.ts';

export class GuestService {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<IGuest[]> {
        return this.#api.findAll(GUESTS_PATH, isGuest);
    }

    /** The guests of these ids; one that is gone is left out. */
    async findByIds(ids: string[]): Promise<IGuest[]> {
        const wanted = [...new Set(ids)].map((id) => encodeURIComponent(id));
        const batches = Array.from({ length: Math.ceil(wanted.length / IDS_PER_REQUEST) }, (_, i) =>
            wanted.slice(i * IDS_PER_REQUEST, (i + 1) * IDS_PER_REQUEST),
        );
        const found = await Promise.all(
            batches.map((batch) =>
                this.#api.findAll(GUESTS_PATH, isGuest, {
                    filter: [`id||$in||${batch.join(',')}`],
                }),
            ),
        );
        return found.flat();
    }

    /** The first guests that the keyword finds, as `searchGuests` does. */
    async search(keyword: string, limit: number): Promise<IGuest[]> {
        const needle = keyword.trim();
        // A server cannot match digits across the dashes of a stored number: read them all.
        if (isPhoneKeyword(needle)) {
            return searchGuests(await this.findAll(), needle).slice(0, limit);
        }
        const or = SEARCHED_COLUMNS.map((column) => `${column}||$cont||${needle}`);
        const { rows } = await this.#api.findPage(GUESTS_PATH, isGuest, { or, limit });
        // The server splits a filter at `||`: a keyword that holds it is checked again here.
        return searchGuests(rows, needle);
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
