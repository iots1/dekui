import { openFormDialog, type FormSave, type IFormSection } from '@dekui/desktop-shell';

import { t } from '../../contracts.text.ts';
import type { IContractTerms } from '../../domain/interfaces/contract-terms.interface.ts';
import type { IAmounts } from '../interfaces/amounts.interface.ts';
import type { IContractDialogOptions } from '../interfaces/contract-dialog-options.interface.ts';

/**
 * The usual two months held and one in advance, following the rent as it is typed until a
 * person types an amount of their own.
 */
function suggester(): (rent: unknown, form: IAmounts) => void {
    const filled: Partial<Record<'deposit_amount' | 'advance_rent', number>> = {};
    return (rent, form): void => {
        const amount = typeof rent === 'number' ? rent : 0;
        for (const [name, months] of [
            ['deposit_amount', 2],
            ['advance_rent', 1],
        ] as const) {
            const now = form.values()[name];
            if (typeof now === 'number' && now !== filled[name]) continue;
            filled[name] = amount * months;
            form.fill(name, amount * months);
        }
    };
}

const schema = (
    { findTenants, tenant, rooms }: IContractDialogOptions,
    suggest = suggester(),
): IFormSection<IContractTerms>[] => [
    {
        title: t('Rental contract'),
        groups: [
            {
                fields: [
                    {
                        name: 'guest_id',
                        label: t('Tenant'),
                        type: 'lookup',
                        search: findTenants,
                        isPickOnly: true,
                        picked: tenant,
                        span: 12,
                        required: true,
                    },
                    {
                        name: 'room_id',
                        label: t('Room'),
                        type: 'combobox',
                        options: rooms,
                        span: 12,
                        required: true,
                    },
                    {
                        name: 'start_date',
                        label: t('Starts'),
                        type: 'date',
                        span: 7,
                        required: true,
                    },
                    { name: 'months', label: t('Months'), type: 'number', span: 5, required: true },
                    {
                        name: 'monthly_rent',
                        label: t('Rent per month'),
                        type: 'number',
                        span: 7,
                        required: true,
                        onChange: (rent, form): void => {
                            suggest(rent, form);
                        },
                    },
                    {
                        name: 'payment_due_day',
                        label: t('Due day of the month'),
                        type: 'number',
                        span: 5,
                        required: true,
                    },
                    {
                        name: 'deposit_amount',
                        label: t('Deposit'),
                        type: 'number',
                        span: 6,
                        required: true,
                    },
                    {
                        name: 'advance_rent',
                        label: t('Rent in advance'),
                        type: 'number',
                        span: 6,
                        required: true,
                    },
                ],
            },
        ],
    },
];

/** -> what was saved, or null when cancelled. */
export const askTerms = <Saved>(
    options: IContractDialogOptions,
    save: FormSave<IContractTerms, Saved>,
): Promise<Saved | null> =>
    openFormDialog({
        title: options.title,
        schema: schema(options),
        values: options.values,
        check: options.check,
        save,
    });
