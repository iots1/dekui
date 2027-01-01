/** /guests */
import type {
    ApiClient,
    Guard,
    IPagedRows,
    IReadOptions,
    IServiceDeps,
    Query,
} from '@dekui/desktop-shell';

import type { IListQuery } from '../../../../../shared/domain/interfaces/list-query.interface.ts';
import type { IGuestDraft } from '../../domain/interfaces/guest-draft.interface.ts';
import { isGuestName, type IGuestName } from '../../domain/models/guest-name.model.ts';
import { isGuest, type IGuest } from '../../domain/models/guest.model.ts';
import { isPhoneKeyword } from '../../domain/phone-search.util.ts';
import { GUESTS_PATH } from '../constants/guests-path.constants.ts';
import { IDS_PER_REQUEST } from '../constants/ids-per-request.constants.ts';
import { NAME_FIELDS } from '../constants/name-fields.constants.ts';
import { NAME_COLUMNS, SEARCHED_COLUMNS } from '../constants/searched-columns.constants.ts';
import { toGuestWriteDTO } from '../guest.mapper.ts';

/** `||` separates the parts of a filter, so a run of bars that was typed counts as one. */
const asValue = (keyword: string): string => keyword.trim().replace(/\|{2,}/g, '|');

/** A filter for each column, of which one has to hold. */
const containing = (columns: readonly string[], needle: string): string[] =>
    columns.map((column) => `${column}||$cont||${needle}`);

export class GuestRepository {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<IGuest[]> {
        return this.#api.findAll(GUESTS_PATH, isGuest);
    }

    /** The guests of these ids; one that is gone is left out. For who may open the Guests page. */
    findByIds(ids: string[]): Promise<IGuest[]> {
        return this.#findInBatches(ids, isGuest);
    }

    /** The names of the guests of these ids, for a page that shows no more of them. */
    findNamesByIds(ids: string[], options: IReadOptions = {}): Promise<IGuestName[]> {
        return this.#findInBatches(ids, isGuestName, { fields: NAME_FIELDS }, options);
    }

    async #findInBatches<Item>(
        ids: string[],
        isItem: Guard<Item>,
        query: Query = {},
        options: IReadOptions = {},
    ): Promise<Item[]> {
        const wanted = [...new Set(ids)].map((id) => encodeURIComponent(id));
        const batches = Array.from({ length: Math.ceil(wanted.length / IDS_PER_REQUEST) }, (_, i) =>
            wanted.slice(i * IDS_PER_REQUEST, (i + 1) * IDS_PER_REQUEST),
        );
        const found = await Promise.all(
            batches.map((batch) => {
                const asked = { ...query, filter: [`id||$in||${batch.join(',')}`] };
                return this.#api.findAll(GUESTS_PATH, isItem, asked, options);
            }),
        );
        return found.flat();
    }

    /** One page of the guests found by name, e-mail or the digits of a phone number. */
    findListPage(
        { page, limit, sort, search }: IListQuery,
        options: IReadOptions = {},
    ): Promise<IPagedRows<IGuest>> {
        const needle = asValue(search);
        const or = needle === '' ? [] : containing(SEARCHED_COLUMNS, needle);
        if (isPhoneKeyword(needle)) or.push(`phone||$digits||${needle}`);
        return this.#api.findPage(GUESTS_PATH, isGuest, { page, limit, sort, or }, options);
    }

    /**
     * The first guests named so in either language, with how many there are: a list of another
     * table is searched by their ids, and no more of them go in one request.
     */
    findByName(keyword: string, options: IReadOptions = {}): Promise<IPagedRows<IGuestName>> {
        const or = containing(NAME_COLUMNS, asValue(keyword));
        const query = { or, limit: IDS_PER_REQUEST, fields: NAME_FIELDS };
        return this.#api.findPage(GUESTS_PATH, isGuestName, query, options);
    }

    /** The first guests that the list page would find for the keyword. */
    async search(keyword: string, limit: number, options: IReadOptions = {}): Promise<IGuest[]> {
        const query = { page: 1, limit, sort: undefined, search: keyword };
        return (await this.findListPage(query, options)).rows;
    }

    save(draft: IGuestDraft, id?: string): Promise<IGuest> {
        const dto = toGuestWriteDTO(draft);
        return id === undefined
            ? this.#api.create(GUESTS_PATH, isGuest, dto)
            : this.#api.update(`${GUESTS_PATH}/${encodeURIComponent(id)}`, isGuest, dto);
    }

    remove(id: string): Promise<void> {
        return this.#api.remove(`${GUESTS_PATH}/${encodeURIComponent(id)}`);
    }
}
