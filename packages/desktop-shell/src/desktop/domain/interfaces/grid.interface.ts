import type { ICell } from './cell.interface.ts';

/** How many cells fit on the screen right now. */
export interface IGrid {
    cols: number;
    rows: number;
    /** True where something else lies over a cell, inside the grid or past its edge. */
    isCovered?: (cell: ICell) => boolean;
}
