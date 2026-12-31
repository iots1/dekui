/** What the room calendar reads for some days: their stays, the guests of those, and the rooms. */
import type { IStayData } from './interfaces/stay-data.interface.ts';
import type { IStayWindowServices } from './interfaces/stay-window-services.interface.ts';
import { byId } from './stay-page.util.ts';

export async function readStayWindow(
    from: string,
    to: string,
    { reservations, guests, rooms }: IStayWindowServices,
): Promise<IStayData> {
    const [stays, allRooms] = await Promise.all([
        reservations.findOverlapping(from, to),
        rooms.findAll(),
    ]);
    const shownGuests = await guests.findNamesByIds(stays.map(({ guest_id }) => guest_id));
    return { stays, guests: byId(shownGuests), rooms: byId(allRooms) };
}
