/** Reads the scans of a contract. A list that a newer question has overtaken is dropped. */
import { createLatest } from '../../../../shared/presenter/latest.util.ts';
import type { ContractFileRepository } from '../infrastructure/repositories/contract-file.repository.ts';
import type { IContractFilesView } from './interfaces/contract-files-view.interface.ts';

export function createScanListReader(
    contractFiles: Pick<ContractFileRepository, 'findAll'>,
    show: IContractFilesView['showFiles'],
): (contractId: string) => Promise<void> {
    const questions = createLatest();
    return async (contractId) => {
        const isLatest = questions.ask();
        try {
            const files = await contractFiles.findAll(contractId);
            if (isLatest()) show(files);
        } catch (error) {
            // Who asked for the latest list tells it: the page's load, or what followed a write.
            if (isLatest()) throw error;
        }
    };
}
