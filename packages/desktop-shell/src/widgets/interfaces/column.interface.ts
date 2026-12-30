import type { Child } from '../../core/types/child.type.ts';
import type { SortValue } from '../../utils/types/sort-value.type.ts';

export interface IColumn<Row> {
    title: string;
    className?: string;
    render: (row: Row) => Child;
    /** `fields` are the API's columns; a leading '-' runs that one backwards. */
    sort?: { value: (row: Row) => SortValue; fields?: string[] };
}
