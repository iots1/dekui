/**
 * Column sorting. A table column is sortable when it has `sort`:
 * { value(row), fields }, `fields` being the data source's columns; a leading '-' runs that one backwards.
 */

export type Direction = 'asc' | 'desc';

/** `column` is the index of a column in the table. */
export interface Sort {
    column: number;
    direction: Direction;
}

export type SortValue = string | number | boolean | null | undefined;

/** Choosing a column again reverses it; a third time returns the list's own order. */
export function nextSort(current: Sort | null, column: number): Sort | null {
    if (current?.column !== column) return { column, direction: 'asc' };
    return current.direction === 'asc' ? { column, direction: 'desc' } : null;
}

const isEmpty = (value: SortValue): boolean =>
    value === null || value === undefined || value === '' || Number.isNaN(value);

const compare = (a: SortValue, b: SortValue): number =>
    typeof a === 'number' && typeof b === 'number'
        ? a - b
        : String(a).localeCompare(String(b), undefined, { numeric: true });

/** Stable, so ties keep the order given. Empty values stay at the bottom in both directions. */
export function sortRows<Row>(
    rows: Row[],
    value: (row: Row) => SortValue,
    direction: Direction,
): Row[] {
    const sign = direction === 'desc' ? -1 : 1;
    return [...rows].sort((a, b) => {
        const left = value(a);
        const right = value(b);
        if (isEmpty(left) || isEmpty(right)) return Number(isEmpty(left)) - Number(isEmpty(right));
        return sign * compare(left, right);
    });
}

/** What a list is asked to be sorted by: "given:asc,family:asc". */
export function sortParam(fields: string[], direction: Direction): string {
    return fields
        .map((field) => {
            const isReversed = field.startsWith('-');
            const isDescending = (direction === 'desc') !== isReversed;
            return `${isReversed ? field.slice(1) : field}:${isDescending ? 'desc' : 'asc'}`;
        })
        .join(',');
}

/** Back to the fields and directions, for an API that writes them differently. */
export const parseSort = (sort: string): { field: string; direction: Direction }[] =>
    sort.split(',').map((part) => {
        const [field = '', direction] = part.split(':');
        return { field, direction: direction === 'desc' ? 'desc' : 'asc' };
    });
