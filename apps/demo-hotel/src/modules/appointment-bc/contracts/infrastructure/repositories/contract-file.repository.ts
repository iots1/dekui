/** /contract-attachments */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

import { isContractFile, type IContractFile } from '../../domain/models/contract-file.model.ts';
import { CONTRACT_ATTACHMENTS_PATH } from '../constants/paths.constants.ts';
import type { IContractFileOwnerDTO } from '../dto/contract-file-owner.dto.ts';

export class ContractFileRepository {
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
        const owner: IContractFileOwnerDTO = { contract_id: contractId };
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
