import type { IBookingRequest } from '../../domain/interfaces/booking-request.interface.ts';
import type { StayPlace } from '../../domain/types/stay-place.type.ts';

export interface IStayActions {
    checkIn: (id: string | undefined) => Promise<void>;
    checkOut: (id: string | undefined) => Promise<void>;
    cancel: (id: string | undefined) => Promise<void>;
    /** Opens the booking form, filled in with what is already known. */
    book: (request: Partial<IBookingRequest>) => Promise<void>;
    reschedule: (id: string, place: StayPlace) => Promise<void>;
}
