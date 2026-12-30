/** How a page asks before deleting, writes, and says that reading failed. */
import { messageOf, type IDataGrid, type IPageContext } from '@dekui/desktop-shell';

import { t } from '../shared.text.ts';
import { KEYS } from '../view/constants/keys.constants.ts';

/** True when the user chose to delete. Cancel is the answer that Enter gives. */
export async function confirmDelete(
    ctx: IPageContext,
    title: string,
    body: string,
): Promise<boolean> {
    const isConfirmed = await ctx.dialog({
        title,
        body,
        actions: [
            { label: t('Delete'), value: true, key: KEYS.yes },
            { label: t('Cancel'), value: null, key: KEYS.back, isPrimary: true },
        ],
    });
    return isConfirmed === true;
}

/** Writes, says what was done, then reads again. A refusal is shown and nothing is read. */
export async function writeThenReload(
    ctx: IPageContext,
    write: () => Promise<unknown>,
    done: string,
    reload: () => Promise<void>,
): Promise<void> {
    try {
        await write();
        ctx.toast(done, 'success');
        await reload();
    } catch (error) {
        ctx.toast(messageOf(error), 'error');
    }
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
