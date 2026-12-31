import { h } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { formatCombo } from '../keymap/keyboard.service.ts';
import type { IPageInfo } from '../utils/interfaces/page-info.interface.ts';
import { rangeText } from '../utils/paginate.util.ts';
import { PAGE_SIZE_STORAGE_KEY, PAGE_SIZES } from './constants/pagination.constants.ts';
import type { IPager } from './interfaces/pager.interface.ts';
import type { IPaginationOptions } from './interfaces/pagination-options.interface.ts';
import { createSelect } from './select.component.ts';

function savedSize(): number {
    const saved = Number(localStorage.getItem(PAGE_SIZE_STORAGE_KEY));
    return PAGE_SIZES.includes(saved) ? saved : 20;
}

/**
 * Table footer. Feed it an IPageInfo; `onPage(page)` asks for another page
 * and `onSize()` says the page size (`pageSize`) changed. The page buttons never take focus:
 * keyboard users turn pages with PageUp/PageDown.
 */
export function createPagination({ onPage, onSize, onDone }: IPaginationOptions): IPager {
    let pageSize = savedSize();
    let meta: IPageInfo = { page: 1, page_size: pageSize, total: 0, total_pages: 1 };

    const button = (label: string, key: string, delta: number): HTMLButtonElement =>
        h(
            'button',
            {
                type: 'button',
                class: 'btn',
                tabindex: -1,
                onmousedown: (event) => event.preventDefault(),
                onclick: () => turn(delta),
            },
            label,
            h('kbd', {}, key),
        );
    const previous = button(t('Previous'), formatCombo('PageUp'), -1);
    const next = button(t('Next'), formatCombo('PageDown'), 1);
    const range = h('span', { class: 'pager__range', role: 'status' });
    const position = h('span', { class: 'num' });
    const size = createSelect({
        label: t('Rows per page'),
        options: PAGE_SIZES.map((rows) => ({
            value: rows,
            label: t('{count} rows', { count: rows }),
        })),
        value: pageSize,
        onChange: (rows) => resize(rows),
        onDone,
    });

    function turn(delta: number): void {
        const target = Math.min(meta.total_pages, Math.max(1, meta.page + delta));
        if (target !== meta.page) onPage(target);
    }

    function resize(rows: number): void {
        pageSize = rows;
        size.set(rows);
        localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(rows));
        onSize();
    }

    function set(incoming: Partial<IPageInfo>): void {
        meta = { ...meta, ...incoming, total_pages: Math.max(1, incoming.total_pages ?? 1) };
        range.textContent = rangeText(meta);
        position.textContent = t('Page {page} of {total}', {
            page: meta.page,
            total: meta.total_pages,
        });
        previous.disabled = meta.page <= 1;
        next.disabled = meta.page >= meta.total_pages;
    }

    set(meta);
    return {
        el: h(
            'div',
            { class: 'pager' },
            range,
            h('label', { class: 'pager__size' }, t('Show'), size.el),
            previous,
            position,
            next,
        ),
        set,
        turn,
        get pageSize(): number {
            return pageSize;
        },
    };
}
