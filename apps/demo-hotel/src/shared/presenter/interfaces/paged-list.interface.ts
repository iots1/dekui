import type { HeldKey } from '../types/held-key.type.ts';

export interface IPagedList<Key extends HeldKey> {
    /** Asks for the page again and keeps the highlighted row, as after a write. */
    reload: () => Promise<void>;
    /** The search box or a filter changed: the first page is asked for, after a pause. */
    search: () => void;
    turn: (page: number) => void;
    /** The order changed: the first page again. */
    resort: () => void;
    /**
     * Runs what acts on the highlighted row: at once, or when the grid shows the answer to what was
     * last asked. It is dropped when that answer does not come.
     */
    whenShown: (action: () => void) => void;
    /** Takes a key of the search box that would act on rows about to be replaced. */
    hold: (event: Key) => boolean;
    /** The page is gone, so its `onClose`: the read on its way is given up, and none follows. */
    close: () => void;
}
