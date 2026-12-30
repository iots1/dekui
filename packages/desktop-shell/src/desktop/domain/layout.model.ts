/**
 * Icons sit on a grid of cells. Like macOS, a column fills before the next one starts.
 */
export interface Cell {
    col: number;
    row: number;
}

/** How many cells fit on the screen right now. */
export interface Grid {
    cols: number;
    rows: number;
    /** True where something else lies over a cell, inside the grid or past its edge. */
    isCovered?: (cell: Cell) => boolean;
}

/**
 * How many whole cells fit along a side. Counted from the lengths, not from the grid's tracks,
 * which include those made for an icon beyond the edge. The pixel allows for rounding.
 */
export const cellsIn = (length: number, cell: number): number =>
    Math.max(1, Math.floor((length + 1) / cell));

/** A rectangle measured from the top left corner of the grid. */
export interface Box {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

/** True for the cells a box reaches into, however little. */
export const reachedBy =
    (box: Box, { width, height }: { width: number; height: number }) =>
    ({ col, row }: Cell): boolean =>
        col * width < box.right &&
        (col + 1) * width > box.left &&
        row * height < box.bottom &&
        (row + 1) * height > box.top;

export interface Keyed {
    key: string;
}

export type Direction = readonly [dx: number, dy: number];

const DIRECTIONS: Record<string, Direction> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
};

export const directionOf = (key: string): Direction | null => DIRECTIONS[key] ?? null;

const at = <Item extends Cell>(items: Item[], { col, row }: Cell): Item | null =>
    items.find((i) => i.col === col && i.row === row) ?? null;
const isCovered = (cell: Cell, grid: Grid): boolean => grid.isCovered?.(cell) === true;
const clamp = (value: number, max: number): number =>
    Math.min(Math.max(value, 0), Math.max(max - 1, 0));

export function freeCell(items: Cell[], grid: Grid): Cell {
    const { cols, rows } = grid;
    for (let col = 0; col < cols; col += 1) {
        for (let row = 0; row < rows; row += 1) {
            const cell = { col, row };
            if (at(items, cell) === null && !isCovered(cell, grid)) return cell;
        }
    }
    // Full screen: start a column past the edge rather than stack two icons.
    return freeCell(items, { ...grid, cols: cols + 1 });
}

/** Moving onto another icon swaps the two. */
export function moveItem<Item extends Keyed & Cell>(
    items: Item[],
    key: string,
    cell: Cell,
    grid: Grid,
): Item[] {
    const item = items.find((i) => i.key === key);
    if (item === undefined) return items;
    const target = { col: clamp(cell.col, grid.cols), row: clamp(cell.row, grid.rows) };
    if (isCovered(target, grid)) return items;
    const other = at(items, target);
    return items.map((i) => {
        if (i.key === key) return { ...i, ...target };
        if (other !== null && i.key === other.key) return { ...i, col: item.col, row: item.row };
        return i;
    });
}

/** One cell that way, or past what covers the cells there. Unmoved at the edge. */
export function nudgeItem<Item extends Keyed & Cell>(
    items: Item[],
    key: string,
    [dx, dy]: Direction,
    grid: Grid,
): Item[] {
    const item = items.find((i) => i.key === key);
    if (item === undefined) return items;
    let cell = { col: item.col + dx, row: item.row + dy };
    while (isCovered(cell, grid)) cell = { col: cell.col + dx, row: cell.row + dy };
    const isOutside =
        cell.col < 0 || cell.row < 0 || cell.col >= grid.cols || cell.row >= grid.rows;
    return isOutside ? items : moveItem(items, key, cell, grid);
}

export function addItem<Item extends Keyed>(
    items: (Item & Cell)[],
    shortcut: Item,
    grid: Grid,
    cell: Cell | null = null,
): (Item & Cell)[] {
    if (items.some((i) => i.key === shortcut.key)) {
        return cell === null ? items : moveItem(items, shortcut.key, cell, grid);
    }
    const isFree = cell !== null && at(items, cell) === null && !isCovered(cell, grid);
    const place = isFree ? cell : freeCell(items, grid);
    return [...items, { ...shortcut, ...place }];
}

export const removeItem = <Item extends Keyed>(items: Item[], key: string): Item[] =>
    items.filter((i) => i.key !== key);

/** Each of `items` in turn goes to the first cell that `placed` leaves free. */
const settle = <Item extends Cell>(items: Item[], placed: Item[], grid: Grid): Item[] =>
    items.reduce((done, item) => [...done, { ...item, ...freeCell(done, grid) }], placed);

/** Keep reading order, close the gaps. */
export const tidy = <Item extends Cell>(items: Item[], grid: Grid): Item[] =>
    settle(
        [...items].sort((a, b) => (a.col === b.col ? a.row - b.row : a.col - b.col)),
        [],
        grid,
    );

/** Icons saved on a bigger screen move into free cells instead of going out of sight. */
export function fitToGrid<Item extends Cell>(items: Item[], grid: Grid): Item[] {
    const inside = items.filter(
        (i) => i.col < grid.cols && i.row < grid.rows && !isCovered(i, grid),
    );
    const outside = items.filter((i) => !inside.includes(i));
    return settle(outside, inside, grid);
}

/** The icon an arrow key should go to, or null at the edge. Prefers the same row or column. */
export function neighbour(
    items: (Keyed & Cell)[],
    key: string,
    [dx, dy]: Direction,
): string | null {
    const from = items.find((i) => i.key === key);
    if (from === undefined) return null;
    const scored = items
        .map((item) => {
            const col = item.col - from.col;
            const row = item.row - from.row;
            const along = col * dx + row * dy;
            const across = Math.abs(col * dy) + Math.abs(row * dx);
            return { item, along, score: along + across * 100 };
        })
        .filter((c) => c.along > 0)
        .sort((a, b) => a.score - b.score);
    return scored[0]?.item.key ?? null;
}
