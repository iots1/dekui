import { h, openMenu, toast, type IMenuItem } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { t } from '../storybook.text.ts';

const guestItems = (): IMenuItem[] =>
    [t('New guest'), t('Edit guest'), t('Delete')].map((title) => ({
        title,
        run: (): void => toast(title),
    }));

const open = (items: IMenuItem[] | Promise<IMenuItem[]>): Promise<void> =>
    openMenu({ title: t('Guest'), items });

/** As a server that takes a moment. */
const later = (items: IMenuItem[]): Promise<IMenuItem[]> =>
    new Promise((resolve) => setTimeout(() => resolve(items), 1500));

const meta: Meta = { title: 'Widgets/Menu' };
export default meta;

/** ↑↓ and Enter, or the item's number. */
export const Actions: StoryObj = {
    render: () =>
        h(
            'button',
            { type: 'button', class: 'btn', onclick: () => void open(guestItems()) },
            t('Open a menu'),
        ),
};

/** Open at once while its entries are read; a number typed meanwhile picks that entry. */
export const Reading: StoryObj = {
    render: () =>
        h(
            'button',
            { type: 'button', class: 'btn', onclick: () => void open(later(guestItems())) },
            t('Open a menu that reads first'),
        ),
};
