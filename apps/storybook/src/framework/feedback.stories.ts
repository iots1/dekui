import { h } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { t } from '../storybook.text.ts';

const meta: Meta = { title: 'Framework/Feedback' };
export default meta;

export const Badges: StoryObj = {
    render: () =>
        h(
            'div',
            { class: 'alerts' },
            h('span', { class: 'badge badge--ok' }, t('Ready')),
            h('span', { class: 'badge badge--warn' }, t('Cleaning')),
            h('span', { class: 'alert alert--danger' }, t('Out of order')),
            h('span', { class: 'tag' }, t('Single')),
            h('span', { class: 'tag tag--primary' }, t('Suite')),
        ),
};

export const Notice: StoryObj = {
    render: () =>
        h('div', { class: 'notice', role: 'status' }, h('span', {}, t('This cannot be undone.'))),
};

export const Empty: StoryObj = {
    render: () => h('p', { class: 'empty' }, t('Nothing here yet')),
};
