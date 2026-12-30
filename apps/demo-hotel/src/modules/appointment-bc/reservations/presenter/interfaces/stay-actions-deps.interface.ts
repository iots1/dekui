import type { IStayData } from './stay-data.interface.ts';

export interface IStayActionsDeps {
    /** What the page has read, or null while it has nothing. */
    data: () => IStayData | null;
    reload: () => Promise<void>;
}
