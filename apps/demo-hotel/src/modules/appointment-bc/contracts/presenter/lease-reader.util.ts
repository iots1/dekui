/** Reads the paper of a contract. An answer that a newer question has overtaken is dropped. */
import { createLatest } from '../../../../shared/presenter/latest.util.ts';
import { canHoldScan } from '../domain/usecases/scan.usecase.ts';
import type { ILeaseReaderOptions } from './interfaces/lease-reader-options.interface.ts';

export function createLeaseReader({
    read,
    show,
    onGone,
    readScans,
    focus,
    onError,
}: ILeaseReaderOptions): () => Promise<void> {
    const questions = createLatest();
    return async () => {
        const isLatest = questions.ask();
        try {
            const lease = await read();
            if (!isLatest()) return;
            if (lease === null) {
                onGone();
                return;
            }
            show(lease);
            if (canHoldScan(lease.contract)) await readScans(lease.contract.id);
            // A newer read may have been asked for while the scans were on their way.
            if (isLatest()) focus();
        } catch (error) {
            if (isLatest()) onError(error);
        }
    };
}
