import type { IDays } from './days.interface.ts';

export interface IRangeReader {
    /** Reads for these days, unless they were the last asked for. */
    ask: (days: IDays) => void;
    /** What was read may be old: the next `ask` reads again. */
    forget: () => void;
    /** Once the last question has been answered, or has failed. */
    settled: () => Promise<void>;
}
