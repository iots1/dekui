import type { IContractFile } from '../../domain/models/contract-file.model.ts';

export interface IContractFiles {
    load: (contractId: string) => Promise<void>;
    add: (file: File) => Promise<void>;
    open: (file: IContractFile) => Promise<void>;
    remove: (file: IContractFile) => Promise<void>;
}
