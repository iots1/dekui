import { openFormDialog, type FormSave, type IFormSection } from '@dekui/desktop-shell';

import { t } from '../../contracts.text.ts';
import type { IEndingInput } from '../../domain/interfaces/ending-input.interface.ts';
import type { IContractEndingOptions } from '../interfaces/contract-ending-options.interface.ts';

const schema = ({ reasons }: IContractEndingOptions): IFormSection<IEndingInput>[] => [
    {
        title: t('Handing back the room'),
        groups: [
            {
                fields: [
                    {
                        name: 'ended_by',
                        label: t('How it ends'),
                        type: 'select',
                        options: reasons,
                        span: 12,
                        required: true,
                    },
                    {
                        name: 'notice_date',
                        label: t('Notice given on'),
                        type: 'date',
                        span: 6,
                        required: true,
                    },
                    {
                        name: 'move_out_date',
                        label: t('Room handed back on'),
                        type: 'date',
                        span: 6,
                        required: true,
                    },
                    {
                        name: 'damage_amount',
                        label: t('Damage'),
                        type: 'number',
                        span: 4,
                        required: true,
                    },
                    {
                        name: 'unpaid_amount',
                        label: t('Still owed'),
                        type: 'number',
                        span: 4,
                        required: true,
                    },
                    {
                        name: 'prepaid_rent',
                        label: t('Rent paid ahead'),
                        type: 'number',
                        span: 4,
                        required: true,
                    },
                ],
            },
        ],
    },
];

/** -> what was saved, or null when cancelled. */
export const askEnding = <Saved>(
    options: IContractEndingOptions,
    save: FormSave<IEndingInput, Saved>,
): Promise<Saved | null> =>
    openFormDialog({
        title: t('End the contract'),
        schema: schema(options),
        values: options.values,
        check: options.check,
        submitLabel: t('Continue'),
        save,
    });
