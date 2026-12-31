import { h, holdKeyboard, openDialog, toast } from '@dekui/desktop-shell';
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

/** As a server that takes a moment. */
async function readThenAsk(): Promise<void> {
    const read = new Promise<void>((resolve) => setTimeout(resolve, 1500));
    if ((await holdKeyboard(read)) !== null) await confirmDelete();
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

/** The keyboard is held while the question is read for: nothing typed meanwhile answers it. */
export const ReadFirst: StoryObj = {
    render: () =>
        h(
            'button',
            { type: 'button', class: 'btn', onclick: () => void readThenAsk() },
            t('Open a dialog that reads first'),
        ),
};
