/** The keys that pages of one kind share. */
import type { IBinding, IDataGrid, IPageContext } from '@dekui/desktop-shell';

import { t } from '../shared.text.ts';

export const closeKey = (ctx: IPageContext): IBinding => ({
    keys: ['Escape'],
    label: t('Close'),
    run: () => ctx.workspace.close(ctx.win),
});

/** A list page: sorting and paging its grid. */
export const gridKeys = <Row>(grid: IDataGrid<Row>): IBinding[] => [
    { keys: ['Alt+R'], label: t('Sort'), run: grid.openSortMenu },
    { keys: ['PageDown'], label: t('Next page'), run: (): void => grid.turn(1) },
    { keys: ['PageUp'], label: t('Previous page'), run: (): void => grid.turn(-1) },
];
