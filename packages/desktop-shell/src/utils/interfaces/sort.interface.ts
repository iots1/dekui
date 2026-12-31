import type { SortDirection } from '../types/sort-direction.type.ts';

/** `column` is the index of a column in the table. */
export interface ISort {
    column: number;
    direction: SortDirection;
}
