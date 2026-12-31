import { openFormDialog, type FormSave, type IFormSection } from '@dekui/desktop-shell';

import type { IBookingRequest } from '../../domain/interfaces/booking-request.interface.ts';
import { t } from '../../reservations.text.ts';
import type { IBookingDialogOptions } from '../interfaces/booking-dialog-options.interface.ts';

const schema = ({
    findGuests,
    guest,
    rooms,
}: IBookingDialogOptions): IFormSection<IBookingRequest>[] => [
    {
        title: t('Reservation'),
        groups: [
            {
                fields: [
                    {
                        name: 'guest_id',
                        label: t('Guest'),
                        type: 'lookup',
                        search: findGuests,
                        isPickOnly: true,
                        picked: guest,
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

/** -> what was booked, or null when cancelled. */
export const askBooking = <Saved>(
    options: IBookingDialogOptions,
    save: FormSave<IBookingRequest, Saved>,
): Promise<Saved | null> =>
    openFormDialog({
        title: t('New reservation'),
        schema: schema(options),
        values: options.values,
        check: options.check,
        submitLabel: t('Book'),
        save,
    });
