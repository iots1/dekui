import {
    openFormDialog,
    type FormCheck,
    type FormSection,
    type Option,
} from '@dekui/desktop-shell';

import type { BookingRequest } from '../../domain/stay.usecase.ts';
import { t } from '../../reservations.text.ts';

interface BookingDialogOptions {
    values: Partial<BookingRequest>;
    guests: Option[];
    /** The rooms free on the nights typed so far. */
    rooms: (values: Partial<BookingRequest>) => Option[];
    check: FormCheck<BookingRequest>;
}

const schema = ({ guests, rooms }: BookingDialogOptions): FormSection<BookingRequest>[] => [
    {
        id: 'booking',
        title: t('Reservation'),
        groups: [
            {
                fields: [
                    {
                        name: 'guest_id',
                        label: t('Guest'),
                        type: 'combobox',
                        options: guests,
                        span: 12,
                        required: true,
                    },
                    {
                        name: 'arrival_date',
                        label: t('Arrival'),
                        type: 'date',
                        span: 7,
                        required: true,
                    },
                    { name: 'nights', label: t('Nights'), type: 'number', span: 5, required: true },
                    {
                        name: 'room_id',
                        label: t('Room'),
                        type: 'combobox',
                        options: rooms,
                        span: 12,
                        required: true,
                    },
                ],
            },
        ],
    },
];

/** -> what was asked for, or null when cancelled. */
export const askBooking = (
    options: BookingDialogOptions,
): Promise<Partial<BookingRequest> | null> =>
    openFormDialog({
        title: t('New reservation'),
        schema: schema(options),
        values: options.values,
        check: options.check,
        submitLabel: t('Book'),
    });
