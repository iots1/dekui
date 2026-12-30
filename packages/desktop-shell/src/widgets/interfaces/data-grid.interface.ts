import type { IPageInfo } from '../../utils/interfaces/page-info.interface.ts';

export interface IDataGrid<Row> {
    el: HTMLElement;
    id: string;
    open: () => void;
    turn: (delta: number) => void;
    openSortMenu: () => void;
    /** For the API when it pages the list; undefined means its default order. */
    readonly sortParam: string | undefined;
    readonly pageSize: number;
    /** Rows on the page being shown. */
    readonly size: number;
    readonly current: Row | null;
    /** `shouldReset`: the question changed, so start again from the first page and row. */
    setRows: (rows: Row[], options?: { meta?: Partial<IPageInfo>; shouldReset?: boolean }) => void;
    /** Before the first rows only: a later reload keeps what is shown, selection included. */
    showLoading: () => void;
    /**
     * Says in the table that the first load failed, with a way to try again. False when rows are
     * already shown: the caller reports the error some other way, so they stay readable.
     */
    showLoadError: (message: string, retry: () => void) => boolean;
    /** True when the table took the key. */
    handleKey: (event: KeyboardEvent) => boolean;
}
