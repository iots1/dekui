import { h, openFormDialog, toast, type FormSection } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { t } from '../storybook.text.ts';

interface GuestDraft {
    name_th: string;
    name_en: string;
    phone: string;
}

async function edit(values?: GuestDraft): Promise<void> {
    const schema: FormSection<GuestDraft>[] = [
        {
            id: 'guest',
            title: t('Guest'),
            groups: [
                {
                    fields: [
                        { name: 'name_th', label: t('Name (Thai)'), required: true, span: 12 },
                        { name: 'name_en', label: t('Name (English)'), span: 12 },
                        { name: 'phone', label: t('Phone'), required: true, span: 6 },
                    ],
                },
            ],
        },
    ];
    const saved = await openFormDialog({
        title: values === undefined ? t('New guest') : t('Edit guest'),
        schema,
        values,
    });
    if (saved === null) toast(t('Cancelled'));
    else toast(t('Saved {name}', { name: saved.name_th ?? '' }), 'success');
}

const trigger = (label: string, values?: GuestDraft): HTMLElement =>
    h(
        'button',
        { type: 'button', class: 'btn btn--primary', onclick: () => void edit(values) },
        label,
    );

const meta: Meta = { title: 'Widgets/Form dialog' };
export default meta;

export const Add: StoryObj = { render: () => trigger(t('New guest')) };
/** Esc asks first when something was typed. */
export const Edit: StoryObj = {
    render: () =>
        trigger(t('Edit guest'), {
            name_th: 'สมชาย ใจดี',
            name_en: 'Somchai Jaidee',
            phone: '081-000-0001',
        }),
};
