/** /contracts */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

import type { IEnding } from '../domain/interfaces/ending.interface.ts';
import type { ContractDraft } from '../domain/types/contract-draft.type.ts';
import type { Contract } from '../domain/types/contract.type.ts';
import type { SignedContract } from '../domain/types/signed-contract.type.ts';

export class ContractService {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<Contract[]> {
        return this.#api.findAll<Contract>('/contracts', { sort: 'contract_number:desc' });
    }

    findOne(id: string): Promise<Contract> {
        return this.#api.findOne<Contract>(`/contracts/${encodeURIComponent(id)}`);
    }

    save(draft: ContractDraft, id?: string): Promise<Contract> {
        return id === undefined
            ? this.#api.create<Contract>('/contracts', draft)
            : this.#api.update<Contract>(`/contracts/${encodeURIComponent(id)}`, draft);
    }

    /** Stores what signing froze, and the stay it booked. */
    saveSigned(id: string, signed: SignedContract, reservationId: string): Promise<Contract> {
        const body = { ...signed, reservation_id: reservationId };
        return this.#api.update<Contract>(`/contracts/${encodeURIComponent(id)}`, body);
    }

    end(id: string, ending: IEnding): Promise<Contract> {
        const body = { ...ending, status: 'ENDED' };
        return this.#api.update<Contract>(`/contracts/${encodeURIComponent(id)}`, body);
    }

    remove(id: string): Promise<void> {
        return this.#api.remove(`/contracts/${encodeURIComponent(id)}`);
    }
}
