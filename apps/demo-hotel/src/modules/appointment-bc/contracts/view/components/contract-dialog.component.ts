import {
    openFormDialog,
    type FormCheck,
    type FormSection,
    type Option,
} from '@dekui/desktop-shell';

import { t } from '../../contracts.text.ts';
import type { ContractTerms } from '../../domain/contract.model.ts';

interface ContractDialogOptions {
    title: string;
    values: Partial<ContractTerms>;
    guests: Option[];
    rooms: Option[];
    check: FormCheck<ContractTerms>;
}

/** What of the form the suggestion reads and writes. */
interface Amounts {
    values: () => Partial<ContractTerms>;
    fill: (name: 'deposit_amount' | 'advance_rent', value: number) => void;
}

/**
 * The usual two months held and one in advance, following the rent as it is typed until a
 * person types an amount of their own.
 */
function suggester(): (rent: unknown, form: Amounts) => void {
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
    { guests, rooms }: ContractDialogOptions,
    suggest = suggester(),
): FormSection<ContractTerms>[] => [
    {
        id: 'contract',
        title: t('Rental contract'),
        groups: [
            {
                fields: [
                    {
                        name: 'guest_id',
                        label: t('Tenant'),
                        type: 'combobox',
                        options: guests,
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

/** -> the terms, or null when cancelled. */
export const askTerms = (options: ContractDialogOptions): Promise<Partial<ContractTerms> | null> =>
    openFormDialog({
        title: options.title,
        schema: schema(options),
        values: options.values,
        check: options.check,
    });
