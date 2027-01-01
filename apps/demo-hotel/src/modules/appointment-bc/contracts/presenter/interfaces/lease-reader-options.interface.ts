import type { ILeaseRecords } from './lease-records.interface.ts';

/** What reading the paper of a contract asks of its page. */
export interface ILeaseReaderOptions {
    /** Null when the tenant or the room of the contract is not there. */
    read: () => Promise<ILeaseRecords | null>;
    show: (lease: ILeaseRecords) => void;
    onGone: () => void;
    readScans: (contractId: string) => Promise<void>;
    focus: () => void;
    onError: (error: unknown) => void;
}
