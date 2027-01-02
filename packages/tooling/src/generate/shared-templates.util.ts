/**
 * What generated pages share, written to src/shared/ with the first page of an application: a
 * page calls these, so that no page holds a copy of its own.
 */

import { pagedListFiles } from './paged-list-templates.util.ts';

/** By path, from src/shared/. */
export const sharedFiles: Record<string, string> = {
    ...pagedListFiles,
    'shared.text.ts': `/** Words that the pages share, or the code in shared/ shows. A module spreads them in. */
import { createTranslator, type Translate } from '@dekui/desktop-shell';

export const COMMON_THAI = {
    Cancel: 'ยกเลิก',
    Close: 'ปิด',
    Delete: 'ลบ',
    'Next page': 'หน้าถัดไป',
    'Previous page': 'หน้าก่อน',
    Sort: 'เรียงลำดับ',
} as const;

export const t: Translate<keyof typeof COMMON_THAI> = createTranslator(COMMON_THAI);
`,
    'presenter/page-keys.util.ts': `/** The keys that pages of one kind share. */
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
`,
    'presenter/page-data.util.ts': `/** How a page asks before deleting. */
import type { IPageContext } from '@dekui/desktop-shell';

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
`,
    'view/search-box.util.ts': `import type { IDataGrid } from '@dekui/desktop-shell';

/**
 * A search box over a grid: typing filters, the arrows drive the grid, Escape clears. A list that
 * the server answers gives \`hold\`, which keeps a key until its rows are there.
 */
export function connectSearch<Row>(
    input: HTMLInputElement,
    grid: IDataGrid<Row>,
    onFilter: () => void,
    hold?: (event: KeyboardEvent) => boolean,
): void {
    input.setAttribute('aria-controls', grid.id);
    input.addEventListener('input', () => {
        onFilter();
    });
    input.addEventListener('keydown', (event) => {
        if (hold?.(event) === true || grid.handleKey(event)) return;
        if (event.key === 'Escape' && input.value !== '') {
            event.preventDefault();
            input.value = '';
            onFilter();
        }
    });
}
`,
    'view/constants/keys.constants.ts': `/** The keys that mean the same on every page. */
export const KEYS = {
    add: 'Alt+A',
    remove: 'Alt+D',
    /** In a question: do it, or go back. */
    yes: 'Y',
    back: 'B',
} as const;
`,
};
