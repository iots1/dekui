/** /contract-attachments */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

import { isContractFile } from '../domain/contract-file.model.ts';
import type { IContractFile } from '../domain/interfaces/contract-file.interface.ts';
import { CONTRACT_ATTACHMENTS_PATH } from './constants/paths.constants.ts';

export class ContractFileService {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(contractId: string): Promise<IContractFile[]> {
        return this.#api.findAll(CONTRACT_ATTACHMENTS_PATH, isContractFile, {
            filter: [`contract_id||$eq||${contractId}`],
            sort: 'created_at:asc',
        });
    }

    attach(contractId: string, file: File): Promise<IContractFile> {
        const owner = { contract_id: contractId };
        return this.#api.upload(CONTRACT_ATTACHMENTS_PATH, isContractFile, file, owner);
    }

    /** A link to the file, good for a short while. */
    linkTo(id: string): Promise<string> {
        return this.#api.downloadUrl(`${CONTRACT_ATTACHMENTS_PATH}/${encodeURIComponent(id)}`);
    }

    remove(id: string): Promise<void> {
        return this.#api.remove(`${CONTRACT_ATTACHMENTS_PATH}/${encodeURIComponent(id)}`);
    }
}
