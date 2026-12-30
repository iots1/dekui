/** /contracts */
import type { ApiClient, ServiceDeps } from '@dekui/desktop-shell';

import type { Contract, ContractDraft, Ending, SignedContract } from '../domain/contract.model.ts';

export class ContractService {
    readonly #api: ApiClient;

    constructor({ api }: ServiceDeps) {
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

    end(id: string, ending: Ending): Promise<Contract> {
        const body = { ...ending, status: 'ENDED' };
        return this.#api.update<Contract>(`/contracts/${encodeURIComponent(id)}`, body);
    }

    remove(id: string): Promise<void> {
        return this.#api.remove(`/contracts/${encodeURIComponent(id)}`);
    }
}
