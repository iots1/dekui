export interface ILeaseState {
    message: string;
    canSign: boolean;
    canEnd: boolean;
    /** Whether scans of the signed paper are kept here. */
    hasFiles: boolean;
}
