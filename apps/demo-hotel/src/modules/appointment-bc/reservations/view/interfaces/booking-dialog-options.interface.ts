import type { FormCheck, Option } from '@dekui/desktop-shell';

import type { IBookingRequest } from '../../domain/interfaces/booking-request.interface.ts';

export interface IBookingDialogOptions {
    values: Partial<IBookingRequest>;
    guests: Option[];
    /** The rooms free on the nights typed so far. */
    rooms: (values: Partial<IBookingRequest>) => Option[];
    check: FormCheck<IBookingRequest>;
}
