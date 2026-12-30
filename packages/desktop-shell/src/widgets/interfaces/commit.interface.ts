import type { IOption } from './option.interface.ts';

/** What the box holds from now on, and what it shows. */
export interface ICommit<Item extends IOption<unknown>> {
    value: Item['value'] | string | null;
    text: string;
    option?: Item;
    isUnmatched?: boolean;
}
