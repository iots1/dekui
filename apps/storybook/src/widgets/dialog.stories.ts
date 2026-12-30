import { h, openDialog, toast } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { t } from '../storybook.text.ts';

async function confirmDelete(): Promise<void> {
    const isConfirmed = await openDialog<boolean>({
        title: t('Delete this guest?'),
        body: t('This cannot be undone.'),
        actions: [
            { label: t('Delete'), value: true, key: 'D' },
            { label: t('Keep it'), value: null, key: 'K', isPrimary: true },
        ],
    });
    if (isConfirmed === true) toast(t('Removed {name}', { name: t('Guest') }), 'success');
    else toast(t('Cancelled'));
}

const meta: Meta = { title: 'Widgets/Dialog' };
export default meta;

/** Esc and Enter both take the harmless answer. */
export const Confirm: StoryObj = {
    render: () =>
        h(
            'button',
            { type: 'button', class: 'btn', onclick: () => void confirmDelete() },
            t('Open a dialog'),
        ),
};
