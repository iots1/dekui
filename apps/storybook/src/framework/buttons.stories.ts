import { h } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { t } from '../storybook.text.ts';

interface ButtonArgs {
    label: string;
    look: '' | 'btn--primary' | 'btn--accent';
    shortcut: string;
    isDisabled: boolean;
}

const meta: Meta<ButtonArgs> = {
    title: 'Framework/Buttons',
    argTypes: { look: { control: 'select', options: ['', 'btn--primary', 'btn--accent'] } },
    args: { label: t('Button'), look: '', shortcut: '', isDisabled: false },
    render: ({ label, look, shortcut, isDisabled }) =>
        h(
            'button',
            { type: 'button', class: `btn ${look}`, disabled: isDisabled },
            label,
            shortcut === '' ? null : h('kbd', {}, shortcut),
        ),
};
export default meta;

export const Plain: StoryObj<ButtonArgs> = {};
/** The one that adds, saves or sends. */
export const Primary: StoryObj<ButtonArgs> = {
    args: { label: t('Primary'), look: 'btn--primary', shortcut: 'Alt+A' },
};
/** Draws the eye without saving anything. */
export const Accent: StoryObj<ButtonArgs> = {
    args: { label: t('Accent'), look: 'btn--accent' },
};
export const Disabled: StoryObj<ButtonArgs> = {
    args: { label: t('Disabled'), isDisabled: true },
};
