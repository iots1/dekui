import type { IBookingRequest } from '../../domain/interfaces/booking-request.interface.ts';

/** What a list opened for one guest or one room says of it. */
export interface IStayNarrowing {
    /** Null for the list of everybody, and while nothing is read. */
    title: string | null;
    /** The guest or the room of the address is not there: the title says which. */
    isMissing: boolean;
    /** What a new reservation starts with. */
    request: Partial<IBookingRequest>;
}
