import { openFormDialog, type IFormSection } from '@dekui/desktop-shell';

import type { IGuestDraft } from '../../domain/interfaces/guest-draft.interface.ts';
import { t } from '../../guests.text.ts';

const SCHEMA: IFormSection<IGuestDraft>[] = [
    {
        id: 'guest',
        title: t('Guest'),
        groups: [
            {
                fields: [
                    {
                        name: 'name_th',
                        label: t('Name (Thai)'),
                        maxLength: 120,
                        span: 12,
                        required: true,
                    },
                    { name: 'name_en', label: t('Name (English)'), maxLength: 120, span: 12 },
                    { name: 'phone', label: t('Phone'), maxLength: 30, span: 5, required: true },
                    { name: 'email', label: t('E-mail'), maxLength: 120, span: 7 },
                    {
                        name: 'address',
                        label: t('Address'),
                        type: 'textarea',
                        maxLength: 300,
                        span: 12,
                    },
                ],
            },
        ],
    },
];

/** Takes what is being edited -> the form values, or null when cancelled. */
export const editGuest = (values?: IGuestDraft): Promise<Partial<IGuestDraft> | null> =>
    openFormDialog({
        title: values === undefined ? t('New guest') : t('Edit guest'),
        schema: SCHEMA,
        values,
    });
