import type { IOption } from './option.interface.ts';

export interface ICommitOptions<Item extends IOption<unknown>> {
    options: Item[];
    value: Item['value'] | string | null;
    text: string;
    highlighted?: Item | null | undefined;
    isPicked?: boolean;
    canBeFreeText?: boolean;
}
