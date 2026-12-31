import { ApiError, h, openFormDialog, toast, type IFormSection } from '@dekui/desktop-shell';
import type { Meta, StoryObj } from '@storybook/html-vite';

import { t } from '../storybook.text.ts';
import { REFUSED_NAME, TAKEN_PHONE } from './constants/form-dialog.constants.ts';
import type { IGuestDraft } from './interfaces/guest-draft.interface.ts';

const schema: IFormSection<IGuestDraft>[] = [
    {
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

async function edit(values?: IGuestDraft): Promise<void> {
    const saved = await openFormDialog({
        title: values === undefined ? t('New guest') : t('Edit guest'),
        schema,
        values,
    });
    if (saved === null) toast(t('Cancelled'));
    else toast(t('Saved {name}', { name: saved.name_th ?? '' }), 'success');
}

/** As a server that takes a moment, and refuses a phone that another guest has. */
async function saveSlowly({ name_th = '', phone }: Partial<IGuestDraft>): Promise<string> {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    if (phone === TAKEN_PHONE) {
        throw new ApiError(409, {
            errors: [
                {
                    code: '23505',
                    title: 'Conflict',
                    detail: 'phone already exists',
                    source: { pointer: '/data/attributes/phone' },
                },
            ],
        });
    }
    if (name_th === REFUSED_NAME) throw new Error(t('The server did not take this guest'));
    return name_th;
}

/** The dialog stays open until the save is answered. */
async function addAndSave(): Promise<void> {
    const saved = await openFormDialog({ title: t('New guest'), schema, save: saveSlowly });
    if (saved === null) toast(t('Cancelled'));
    else toast(t('Saved {name}', { name: saved }), 'success');
}

const button = (label: string, run: () => Promise<void>): HTMLElement =>
    h('button', { type: 'button', class: 'btn btn--primary', onclick: () => void run() }, label);

const trigger = (label: string, values?: IGuestDraft): HTMLElement =>
    button(label, () => edit(values));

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
/**
 * The phone 081-000-0001 is refused on its field, and the name "refuse" at the top of the form. What
 * was typed stays.
 */
export const SlowAndRefused: StoryObj = {
    render: () =>
        h(
            'div',
            {},
            h('p', {}, t('Refused: the phone 081-000-0001, and the Thai name "refuse"')),
            button(t('New guest'), addAndSave),
        ),
};
