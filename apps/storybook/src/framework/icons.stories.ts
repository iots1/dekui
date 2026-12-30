import { glyph, h } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { ICON_NAMES } from './constants/icons.constants.ts';

const meta: Meta = { title: 'Framework/Icons' };
export default meta;

export const All: StoryObj = {
    render: () =>
        h(
            'ul',
            { class: 'alerts' },
            ICON_NAMES.map((name) => h('li', { class: 'tag' }, glyph(name), ' ', name)),
        ),
};
