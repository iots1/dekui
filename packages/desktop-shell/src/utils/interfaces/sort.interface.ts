import type { Direction } from '../types/direction.type.ts';

/** `column` is the index of a column in the table. */
export interface ISort {
    column: number;
    direction: Direction;
}
