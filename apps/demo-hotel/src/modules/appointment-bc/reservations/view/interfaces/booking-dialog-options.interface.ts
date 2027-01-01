import type { FormCheck, ILookupItem, IOption } from '@dekui/desktop-shell';

import type { IBookingRequest } from '../../domain/interfaces/booking-request.interface.ts';

export interface IBookingDialogOptions {
    values: Partial<IBookingRequest>;
    /** The guests named by what is typed. `signal` gives the search up. */
    findGuests: (keyword: string, signal: AbortSignal) => Promise<ILookupItem[]>;
    /** The guest the form starts with. */
    guest: ILookupItem | undefined;
    /** The rooms free on the nights typed so far. */
    rooms: (values: Partial<IBookingRequest>) => IOption[];
    check: FormCheck<IBookingRequest>;
}
