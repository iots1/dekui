/** /contract-attachments */
import type { ApiClient, ServiceDeps } from '@dekui/desktop-shell';

import type { ContractFile } from '../domain/contract-file.model.ts';

export class ContractFileService {
    readonly #api: ApiClient;

    constructor({ api }: ServiceDeps) {
        this.#api = api;
    }

    findAll(contractId: string): Promise<ContractFile[]> {
        return this.#api.findAll<ContractFile>('/contract-attachments', {
            filter: [`contract_id||$eq||${contractId}`],
            sort: 'created_at:asc',
        });
    }

    attach(contractId: string, file: File): Promise<ContractFile> {
        const owner = { contract_id: contractId };
        return this.#api.upload<ContractFile>('/contract-attachments', file, owner);
    }

    /** A link to the file, good for a short while. */
    linkTo(id: string): Promise<string> {
        return this.#api.downloadUrl(`/contract-attachments/${encodeURIComponent(id)}`);
    }

    remove(id: string): Promise<void> {
        return this.#api.remove(`/contract-attachments/${encodeURIComponent(id)}`);
    }
}
