/** How a page writes, saves a form, and says that reading failed. */
import type { IPageContext } from '../core/interfaces/page-context.interface.ts';
import { messageOf } from '../utils/error.util.ts';
import type { IDataGrid } from '../widgets/interfaces/data-grid.interface.ts';

/** Writes, says what was done or why not, then reads again. */
export async function writeThenReload(
    ctx: Pick<IPageContext, 'toast'>,
    write: () => Promise<unknown>,
    done: string,
    reload: () => Promise<void>,
): Promise<void> {
    try {
        await write();
        ctx.toast(done, 'success');
    } catch (error) {
        ctx.toast(messageOf(error), 'error');
    }
    // After a refusal too: the screen must show what is really there.
    await reload();
}

/**
 * The `save` of a form. A refusal keeps the form open, and the page behind it is read again at once:
 * however the form is left, the screen then shows what is really there.
 */
export function readAgainOnRefusal<Values, Saved>(
    save: (values: Values) => Promise<Saved>,
    reload: () => Promise<void>,
): (values: Values) => Promise<Saved> {
    return async (values) => {
        try {
            return await save(values);
        } catch (error) {
            void reload();
            throw error;
        }
    };
}

/** In the grid while it has no rows yet, as a toast after that. */
export function showLoadError<Row>(
    ctx: IPageContext,
    grid: IDataGrid<Row>,
    error: unknown,
    retry: () => Promise<void>,
): void {
    const message = messageOf(error);
    if (!grid.showLoadError(message, () => void retry())) ctx.toast(message, 'error');
}
