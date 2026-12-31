/** What is read before the booking form opens. The guests are not: they are asked for by name. */
import type { IBookingChoices } from './interfaces/booking-choices.interface.ts';
import type { IBookingServices } from './interfaces/booking-services.interface.ts';

export async function readBookingChoices(
    guestId: string | undefined,
    { reservations, guests }: IBookingServices,
): Promise<IBookingChoices> {
    const [holdingStays, [guest]] = await Promise.all([
        reservations.findHolding(),
        guests.findNamesByIds(guestId === undefined ? [] : [guestId]),
    ]);
    return { holdingStays, guest };
}
