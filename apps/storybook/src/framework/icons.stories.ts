import { glyph, h } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

const NAMES = [
    'bed',
    'calendar',
    'chevron-down',
    'dots',
    'layout-grid-add',
    'palette',
    'search',
    'settings',
    'template',
    'trash',
    'user',
    'user-circle',
    'user-plus',
    'users',
    'x',
];

const meta: Meta = { title: 'Framework/Icons' };
export default meta;

export const All: StoryObj = {
    render: () =>
        h(
            'ul',
            { class: 'alerts' },
            NAMES.map((name) => h('li', { class: 'tag' }, glyph(name), ' ', name)),
        ),
};
