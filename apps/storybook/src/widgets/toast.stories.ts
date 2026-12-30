import { h, toast } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { t } from '../storybook.text.ts';
import type { IToastArgs } from './interfaces/toast-args.interface.ts';

const meta: Meta<IToastArgs> = {
    title: 'Widgets/Toast',
    argTypes: { tone: { control: 'inline-radio', options: ['info', 'success', 'error'] } },
    args: { message: t('Saved {name}', { name: t('Guest') }), tone: 'success' },
    render: ({ message, tone }) =>
        h(
            'button',
            { type: 'button', class: 'btn', onclick: () => toast(message, tone) },
            t('Show a message'),
        ),
};
export default meta;

export const Message: StoryObj<IToastArgs> = {};
