/** The `save` of the booking form: the rule of the front desk, then the new stay. */
import type { FormSave } from '@dekui/desktop-shell';

import type { IBookingRequest } from '../domain/interfaces/booking-request.interface.ts';
import type { IReservation } from '../domain/models/reservation.model.ts';
import { isBookingRequest } from '../domain/usecases/occupancy.usecase.ts';
import { book } from '../domain/usecases/stay.usecase.ts';
import type { IBookingSaveDeps } from './interfaces/booking-save-deps.interface.ts';
import { stayRefusalTextOf } from './stay-refusal.util.ts';

export function createBookingSave({
    reservations,
    stays,
    today,
}: IBookingSaveDeps): FormSave<IBookingRequest, IReservation> {
    return async (values) => {
        if (!isBookingRequest(values)) return null;
        const outcome = book(values, stays, today);
        if (outcome.error !== undefined) throw new Error(stayRefusalTextOf(outcome.error));
        return reservations.create(outcome.result);
    };
}
