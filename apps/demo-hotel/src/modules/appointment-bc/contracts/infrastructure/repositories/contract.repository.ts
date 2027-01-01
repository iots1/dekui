/** /contracts */
import type { ApiClient, IPagedRows, IReadOptions, IServiceDeps } from '@dekui/desktop-shell';

import { CONTRACT_ACTIONS } from '../../domain/constants/actions.constants.ts';
import type { IContractListQuery } from '../../domain/interfaces/contract-list-query.interface.ts';
import type { IContractPaper } from '../../domain/interfaces/contract-paper.interface.ts';
import type { IEndingInput } from '../../domain/interfaces/ending-input.interface.ts';
import { isContract, type IContract } from '../../domain/models/contract.model.ts';
import type { ContractDraft } from '../../domain/types/contract-draft.type.ts';
import { numberPrefixOf } from '../../domain/usecases/contract-number.usecase.ts';
import { CONTRACTS_PATH } from '../constants/paths.constants.ts';

/** A filter that holds for one of these ids, or none at all for no id. */
const oneOf = (column: string, ids: string[]): string[] =>
    ids.length === 0
        ? []
        : [`${column}||$in||${ids.map((id) => encodeURIComponent(id)).join(',')}`];

export class ContractRepository {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<IContract[]> {
        return this.#api.findAll(CONTRACTS_PATH, isContract, { sort: 'contract_number:desc' });
    }

    /** One page of the list, the latest number first unless another order is asked for. */
    findListPage(
        { page, limit, sort, search, guestIds, roomIds }: IContractListQuery,
        options: IReadOptions = {},
    ): Promise<IPagedRows<IContract>> {
        // `||` separates the parts of a filter, so a run of bars that was typed counts as one.
        const needle = search.trim().replace(/\|{2,}/g, '|');
        const or =
            needle === ''
                ? []
                : [
                      `contract_number||$cont||${needle}`,
                      ...oneOf('guest_id', guestIds),
                      ...oneOf('room_id', roomIds),
                  ];
        // Contracts that are alike in the order asked for stay in the order of their numbers.
        const ordered =
            sort === undefined ? 'contract_number:desc' : `${sort},contract_number:desc`;
        const query = { page, limit, or, sort: ordered };
        return this.#api.findPage(CONTRACTS_PATH, isContract, query, options);
    }

    /** Those numbered in a year, which the next number is counted on from. */
    findNumberedIn(year: string): Promise<IContract[]> {
        const prefix = encodeURIComponent(numberPrefixOf(year));
        return this.#api.findAll(CONTRACTS_PATH, isContract, {
            filter: [`contract_number||$starts||${prefix}`],
        });
    }

    findOne(id: string): Promise<IContract> {
        return this.#api.findOne(`${CONTRACTS_PATH}/${encodeURIComponent(id)}`, isContract);
    }

    save(draft: ContractDraft, id?: string): Promise<IContract> {
        return id === undefined
            ? this.#api.create(CONTRACTS_PATH, isContract, draft)
            : this.#api.update(`${CONTRACTS_PATH}/${encodeURIComponent(id)}`, isContract, draft);
    }

    /**
     * Marks a draft as signed and books its room: one request. `paper` is what was confirmed, so that
     * a draft changed since is not signed as that.
     */
    sign(id: string, paper: IContractPaper): Promise<IContract> {
        const contract = `${CONTRACTS_PATH}/${encodeURIComponent(id)}`;
        return this.#api.act(`${contract}/${CONTRACT_ACTIONS.sign}`, isContract, paper);
    }

    /** Ends a signed contract and frees its room from the day it is handed back: one request. */
    end(id: string, input: IEndingInput): Promise<IContract> {
        const contract = `${CONTRACTS_PATH}/${encodeURIComponent(id)}`;
        return this.#api.act(`${contract}/${CONTRACT_ACTIONS.end}`, isContract, input);
    }

    remove(id: string): Promise<void> {
        return this.#api.remove(`${CONTRACTS_PATH}/${encodeURIComponent(id)}`);
    }
}
