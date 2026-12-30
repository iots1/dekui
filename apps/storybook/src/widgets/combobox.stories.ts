import { createCombobox, h } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { roomTypes } from '../sample.util.ts';
import { t } from '../storybook.text.ts';
import type { IComboboxArgs } from './interfaces/combobox-args.interface.ts';

const meta: Meta<IComboboxArgs> = {
    title: 'Widgets/Combobox',
    args: { canBeFreeText: false },
    render: ({ canBeFreeText }) => {
        const combobox = createCombobox({ id: 'room-type', getOptions: roomTypes, canBeFreeText });
        return h(
            'div',
            { class: 'field', style: 'max-width: 20rem; min-height: 12rem' },
            h('label', { for: 'room-type' }, t('Room type')),
            combobox.el,
        );
    },
};
export default meta;

/** Type a code or part of the name, then Enter. ↓ opens the list. */
export const RoomType: StoryObj<IComboboxArgs> = {};
export const FreeText: StoryObj<IComboboxArgs> = { args: { canBeFreeText: true } };
