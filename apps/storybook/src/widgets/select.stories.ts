import { createSelect, toast, type OptionValue } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { roomTypes } from '../sample.util.ts';
import { t } from '../storybook.text.ts';

const meta: Meta = { title: 'Widgets/Select' };
export default meta;

/** For a short list that acts as a filter; forms use the combobox. */
export const Filter: StoryObj = {
    render: () => {
        const options = roomTypes();
        return createSelect<OptionValue | null>({
            label: t('Room type'),
            options,
            value: 'single',
            onChange: (value) =>
                toast(options.find((option) => option.value === value)?.label ?? ''),
        }).el;
    },
};
