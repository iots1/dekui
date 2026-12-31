/**
 * Icons sit on a grid of cells. A column fills before the next one starts.
 */
import { ARROW_CELL_DIRECTIONS } from './constants/grid.constants.ts';
import type { IBox } from './interfaces/box.interface.ts';
import type { ICell } from './interfaces/cell.interface.ts';
import type { IGrid } from './interfaces/grid.interface.ts';
import type { IKeyed } from './interfaces/keyed.interface.ts';
import type { GridStep } from './types/grid-step.type.ts';

/** The size of the first of the grid's tracks. A page without a theme has none: `fallback`. */
export function cellSizeOf(tracks: string, fallback: number): number {
    const size = Number.parseFloat(tracks);
    return size > 0 ? size : fallback;
}

/**
 * How many whole cells fit along a side. Counted from the lengths, not from the grid's tracks,
 * which include those made for an icon beyond the edge. The pixel allows for rounding.
 */
export const cellsIn = (length: number, cell: number): number =>
    Math.max(1, Math.floor((length + 1) / cell));

/** True for the cells a box reaches into, however little. */
export const reachedBy =
    (box: IBox, { width, height }: { width: number; height: number }) =>
    ({ col, row }: ICell): boolean =>
        col * width < box.right &&
        (col + 1) * width > box.left &&
        row * height < box.bottom &&
        (row + 1) * height > box.top;

export const directionOf = (key: string): GridStep | null => ARROW_CELL_DIRECTIONS[key] ?? null;

const at = <Item extends ICell>(items: Item[], { col, row }: ICell): Item | null =>
    items.find((item) => item.col === col && item.row === row) ?? null;
const isCovered = (cell: ICell, grid: IGrid): boolean => grid.isCovered?.(cell) === true;
const clamp = (value: number, max: number): number =>
    Math.min(Math.max(value, 0), Math.max(max - 1, 0));

/** On a full screen it is in a column past the edge, rather than under another icon. */
export function freeCell(items: ICell[], grid: IGrid): ICell {
    // Not Math.max: it would let NaN through, and no cell would ever be free.
    const rows = grid.rows >= 1 ? grid.rows : 1;
    for (let col = 0; ; col += 1) {
        for (let row = 0; row < rows; row += 1) {
            const cell = { col, row };
            if (at(items, cell) === null && !isCovered(cell, grid)) return cell;
        }
    }
}

/** Moving onto another icon swaps the two. */
export function moveItem<Item extends IKeyed & ICell>(
    items: Item[],
    key: string,
    cell: ICell,
    grid: IGrid,
): Item[] {
    const item = items.find((candidate) => candidate.key === key);
    if (item === undefined) return items;
    const target = { col: clamp(cell.col, grid.cols), row: clamp(cell.row, grid.rows) };
    if (isCovered(target, grid)) return items;
    const other = at(items, target);
    return items.map((current) => {
        if (current.key === key) return { ...current, ...target };
        if (other !== null && current.key === other.key)
            return { ...current, col: item.col, row: item.row };
        return current;
    });
}

/** One cell that way, or past what covers the cells there. Unmoved at the edge. */
export function nudgeItem<Item extends IKeyed & ICell>(
    items: Item[],
    key: string,
    [dx, dy]: GridStep,
    grid: IGrid,
): Item[] {
    const item = items.find((candidate) => candidate.key === key);
    if (item === undefined) return items;
    let cell = { col: item.col + dx, row: item.row + dy };
    while (isCovered(cell, grid)) cell = { col: cell.col + dx, row: cell.row + dy };
    const isOutside =
        cell.col < 0 || cell.row < 0 || cell.col >= grid.cols || cell.row >= grid.rows;
    return isOutside ? items : moveItem(items, key, cell, grid);
}

export function addItem<Item extends IKeyed>(
    items: (Item & ICell)[],
    shortcut: Item,
    grid: IGrid,
    cell: ICell | null = null,
): (Item & ICell)[] {
    if (items.some((item) => item.key === shortcut.key)) {
        return cell === null ? items : moveItem(items, shortcut.key, cell, grid);
    }
    const isFree = cell !== null && at(items, cell) === null && !isCovered(cell, grid);
    const place = isFree ? cell : freeCell(items, grid);
    return [...items, { ...shortcut, ...place }];
}

export const removeItem = <Item extends IKeyed>(items: Item[], key: string): Item[] =>
    items.filter((item) => item.key !== key);

/** Each of `items` in turn goes to the first cell that `placed` leaves free. */
const settle = <Item extends ICell>(items: Item[], placed: Item[], grid: IGrid): Item[] =>
    items.reduce((done, item) => [...done, { ...item, ...freeCell(done, grid) }], placed);

/** Keep reading order, close the gaps. */
export const tidy = <Item extends ICell>(items: Item[], grid: IGrid): Item[] =>
    settle(
        [...items].sort((a, b) => (a.col === b.col ? a.row - b.row : a.col - b.col)),
        [],
        grid,
    );

/** Icons saved on a bigger screen move into free cells instead of going out of sight. */
export function fitToGrid<Item extends ICell>(items: Item[], grid: IGrid): Item[] {
    const inside = items.filter(
        (item) => item.col < grid.cols && item.row < grid.rows && !isCovered(item, grid),
    );
    const outside = items.filter((item) => !inside.includes(item));
    return settle(outside, inside, grid);
}

/** The icon an arrow key should go to, or null at the edge. Prefers the same row or column. */
export function neighbour(
    items: (IKeyed & ICell)[],
    key: string,
    [dx, dy]: GridStep,
): string | null {
    const from = items.find((item) => item.key === key);
    if (from === undefined) return null;
    const scored = items
        .map((item) => {
            const col = item.col - from.col;
            const row = item.row - from.row;
            const along = col * dx + row * dy;
            const across = Math.abs(col * dy) + Math.abs(row * dx);
            return { item, along, score: along + across * 100 };
        })
        .filter((candidate) => candidate.along > 0)
        .sort((a, b) => a.score - b.score);
    return scored[0]?.item.key ?? null;
}
