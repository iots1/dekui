import type { IColumn } from './column.interface.ts';

export interface IDataGridOptions<Row> {
    columns: IColumn<Row>[];
    onOpen: (row: Row) => void;
    onSelect?: (row: Row | null, rowId: string) => void;
    /** Needed when the server pages the list, and `onSort` when it sorts it. */
    onPage?: (page: number) => void;
    onSort?: () => void;
    /** The keyboard goes back to the page, after a choice in the footer. */
    onDone?: () => void;
    emptyText: string;
}
