/** What a list opened for one guest or one room says of it. No view, so a test can call it. */
import { localized } from '@dekui/desktop-shell';

import type { IBookingRequest } from '../domain/interfaces/booking-request.interface.ts';
import { t } from '../reservations.text.ts';
import type { IStayData } from './interfaces/stay-data.interface.ts';
import type { IStayNarrowing } from './interfaces/stay-narrowing.interface.ts';

export function narrowingOf(
    { guest, room }: { guest: string | undefined; room: string | undefined },
    data: Pick<IStayData, 'guests' | 'rooms'> | null,
): IStayNarrowing {
    const request: Partial<IBookingRequest> = {};
    if (data === null) return { title: null, isMissing: false, request };
    if (guest !== undefined) {
        const found = data.guests.get(guest);
        if (found === undefined) return { title: t('Guest not found'), isMissing: true, request };
        request.guest_id = guest;
        const title = t('Reservations of {name}', { name: localized(found.name) });
        return { title, isMissing: false, request };
    }
    if (room !== undefined) {
        const found = data.rooms.get(room);
        if (found === undefined) return { title: t('Room not found'), isMissing: true, request };
        request.room_id = room;
        const title = t('Reservations of room {room}', { room: found.number });
        return { title, isMissing: false, request };
    }
    return { title: null, isMissing: false, request };
}
