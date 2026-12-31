import { createDataGrid, h, localized, toast } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import type { ISampleGuest } from '../interfaces/sample-guest.interface.ts';
import { sampleGuests } from '../sample.util.ts';
import { t } from '../storybook.text.ts';
import type { IGridArgs } from './interfaces/grid-args.interface.ts';

/** Put together as a list page does it: the search box keeps the keyboard and drives the table. */
function render({ count, state }: IGridArgs): HTMLElement {
    const input = h('input', {
        type: 'text',
        autocomplete: 'off',
        class: 'toolbar__search',
        'aria-label': t('Search guests'),
        placeholder: t('Search by name or phone'),
    });
    const grid = createDataGrid<ISampleGuest>({
        emptyText: t('No guest found'),
        onOpen: (row) => toast(t('Opened {name}', { name: localized(row.name) })),
        onDone: () => input.focus(),
        columns: [
            {
                title: t('Name'),
                render: (row): string => localized(row.name),
                sort: { value: (row): string => localized(row.name) },
            },
            {
                title: t('Phone'),
                render: (row): string => row.phone,
                sort: { value: (row): string => row.phone },
            },
        ],
    });
    const guests = sampleGuests(count);
    const show = (): void => {
        const keyword = input.value.trim().toLowerCase();
        const rows = guests.filter((guest) =>
            `${localized(guest.name)} ${guest.phone}`.toLowerCase().includes(keyword),
        );
        grid.setRows(rows, { shouldReset: true });
    };
    input.setAttribute('aria-controls', grid.id);
    input.addEventListener('input', show);
    input.addEventListener('keydown', (event) => {
        if (grid.handleKey(event)) return;
        // In an application the page's keymap turns the pages.
        if (event.key !== 'PageDown' && event.key !== 'PageUp') return;
        event.preventDefault();
        grid.turn(event.key === 'PageDown' ? 1 : -1);
    });

    if (state === 'rows') show();
    else if (state === 'loading') grid.showLoading();
    else grid.showLoadError(t('The server did not answer'), () => show());

    return h(
        'div',
        { class: 'list-page' },
        h(
            'div',
            { class: 'toolbar' },
            input,
            h(
                'button',
                { type: 'button', class: 'btn', onclick: () => grid.openSortMenu() },
                t('Sort'),
            ),
        ),
        grid.el,
    );
}

const meta: Meta<IGridArgs> = {
    title: 'Widgets/Data grid',
    argTypes: {
        count: { control: { type: 'number', min: 0, max: 500 } },
        state: { control: 'inline-radio', options: ['rows', 'loading', 'failed'] },
    },
    args: { count: 42, state: 'rows' },
    render,
};
export default meta;

/** ↑↓ moves the row, Enter opens it, typing filters. */
export const Rows: StoryObj<IGridArgs> = {};
export const Empty: StoryObj<IGridArgs> = { args: { count: 0 } };
export const Loading: StoryObj<IGridArgs> = { args: { state: 'loading' } };
export const Failed: StoryObj<IGridArgs> = { args: { state: 'failed' } };
