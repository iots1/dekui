import type { IDays } from './days.interface.ts';

export interface IRangeReaderOptions<Answer> {
    read: (days: IDays) => Promise<Answer>;
    /** The answer to the latest question, with the days it was asked for. */
    show: (answer: Answer, days: IDays) => void;
    onError: (error: unknown) => void;
}
