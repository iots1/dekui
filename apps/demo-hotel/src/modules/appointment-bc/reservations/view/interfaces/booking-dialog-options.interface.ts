import type { FormCheck, IOption } from '@dekui/desktop-shell';

import type { IBookingRequest } from '../../domain/interfaces/booking-request.interface.ts';

export interface IBookingDialogOptions {
    values: Partial<IBookingRequest>;
    guests: IOption[];
    /** The rooms free on the nights typed so far. */
    rooms: (values: Partial<IBookingRequest>) => IOption[];
    check: FormCheck<IBookingRequest>;
}
