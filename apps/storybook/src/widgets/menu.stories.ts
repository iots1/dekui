import { h, openMenu, toast } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { t } from '../storybook.text.ts';

const open = (): Promise<void> =>
    openMenu({
        title: t('Guest'),
        items: [t('New guest'), t('Edit guest'), t('Delete')].map((title) => ({
            title,
            run: (): void => toast(title),
        })),
    });

const meta: Meta = { title: 'Widgets/Menu' };
export default meta;

/** ↑↓ and Enter, or the item's number. */
export const Actions: StoryObj = {
    render: () =>
        h('button', { type: 'button', class: 'btn', onclick: () => void open() }, t('Open a menu')),
};
