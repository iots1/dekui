/** What the list and the calendar both do to stays. */
import {
    addDays,
    joinFacts,
    localized,
    messageOf,
    todayIso,
    type IPageContext,
} from '@dekui/desktop-shell';

import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import type { IGuest } from '../../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { IRoom } from '../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { IBookingRequest } from '../domain/interfaces/booking-request.interface.ts';
import type { IReservation } from '../domain/interfaces/reservation.interface.ts';
import { isBookingRequest, isRoomFree } from '../domain/reservation.model.ts';
import { book, cancel, checkIn, checkOut, reschedule } from '../domain/stay.usecase.ts';
import { t } from '../reservations.text.ts';
import { askBooking } from '../view/components/reservation-dialog.component.ts';
import type { IStayActionsDeps } from './interfaces/stay-actions-deps.interface.ts';
import type { IStayActions } from './interfaces/stay-actions.interface.ts';
import type { IStayData } from './interfaces/stay-data.interface.ts';
import type { IStayScope } from './interfaces/stay-scope.interface.ts';
import { stayRefusalTextOf } from './stay-refusal.util.ts';

const byId = <Item extends { id: string }>(items: Item[]): Map<string, Item> =>
    new Map(items.map((item) => [item.id, item]));

export async function readStayData(
    ctx: IPageContext,
    { guest, room }: IStayScope = {},
): Promise<IStayData> {
    const { reservations, guests, rooms } = ctx.services;
    const isWhole = guest === undefined && room === undefined;
    const readStays = (): Promise<IReservation[]> => {
        if (guest !== undefined) return reservations.findOfGuest(guest);
        if (room !== undefined) return reservations.findOfRoom(room);
        return reservations.findAll();
    };
    const staysRead = readStays();
    // The guest the page is for is named in its title, with or without a stay.
    const readGuests = async (): Promise<IGuest[]> => {
        const ids = (await staysRead).map(({ guest_id }) => guest_id);
        return guests.findByIds(guest === undefined ? ids : [guest, ...ids]);
    };
    const [stays, shownGuests, allRooms] = await Promise.all([
        staysRead,
        isWhole ? guests.findAll() : readGuests(),
        rooms.findAll(),
    ]);
    return { stays, guests: byId(shownGuests), rooms: byId(allRooms) };
}

export function createStayActions(
    ctx: IPageContext,
    { data, reload }: IStayActionsDeps,
): IStayActions {
    const { reservations, rooms, guests } = ctx.services;

    /** Writes, then reads again. */
    async function change(write: () => Promise<unknown>, done: string): Promise<void> {
        try {
            await write();
            ctx.toast(done, 'success');
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
        // After a refusal too: the screen must show what is really there.
        await reload();
    }

    function find(id: string | undefined): { stay: IReservation; room: IRoom } | null {
        const stayData = data();
        const stay = stayData?.stays.find((stay) => stay.id === id);
        const room = stay === undefined ? undefined : stayData?.rooms.get(stay.room_id);
        return stay === undefined || room === undefined ? null : { stay, room };
    }

    return {
        async checkIn(id): Promise<void> {
            const found = find(id);
            if (found === null) return;
            const { stay, room } = found;
            const outcome = checkIn(stay, room, todayIso());
            if (outcome.error !== undefined) {
                ctx.toast(stayRefusalTextOf(outcome.error), 'error');
                return;
            }
            await change(
                () => reservations.setStatus(stay.id, outcome.result.status),
                t('Checked in'),
            );
        },

        async checkOut(id): Promise<void> {
            const found = find(id);
            if (found === null) return;
            const { stay, room } = found;
            const outcome = checkOut(stay, room);
            if (outcome.error !== undefined) {
                ctx.toast(stayRefusalTextOf(outcome.error), 'error');
                return;
            }
            const { result } = outcome;
            await change(
                async () => {
                    await reservations.setStatus(stay.id, result.stay.status);
                    await rooms.setStatus(room.id, result.room.status);
                },
                t('Checked out. Room {room} needs cleaning', { room: room.number }),
            );
        },

        async cancel(id): Promise<void> {
            const found = find(id);
            if (found === null) return;
            const { stay, room } = found;
            const outcome = cancel(stay);
            if (outcome.error !== undefined) {
                ctx.toast(stayRefusalTextOf(outcome.error), 'error');
                return;
            }
            const guest = localized(data()?.guests.get(stay.guest_id)?.name);
            const isConfirmed = await ctx.dialog({
                title: t('Cancel this reservation?'),
                body: t('{guest}, room {room}', { guest, room: room.number }),
                actions: [
                    { label: t('Cancel reservation'), value: true, key: KEYS.yes },
                    { label: t('Keep it'), value: null, key: KEYS.back, isPrimary: true },
                ],
            });
            if (isConfirmed !== true) return;
            await change(
                () => reservations.setStatus(stay.id, outcome.result.status),
                t('Reservation cancelled'),
            );
        },

        async book(request): Promise<void> {
            const stayData = data();
            if (stayData === null) return;
            // The form offers every guest and any night: more than a page may have read.
            let holdingStays: IReservation[];
            let allGuests: IGuest[];
            try {
                [holdingStays, allGuests] = await Promise.all([
                    reservations.findHolding(),
                    guests.findAll(),
                ]);
            } catch (error) {
                ctx.toast(messageOf(error), 'error');
                return;
            }
            const today = todayIso();
            const freeRooms = ({ arrival_date, nights }: Partial<IBookingRequest>): IRoom[] => {
                const bookableRooms = [...stayData.rooms.values()].filter(
                    (room) => room.status !== 'MAINTENANCE',
                );
                if (arrival_date === undefined || nights === undefined || !(nights >= 1)) {
                    return bookableRooms;
                }
                const departure = addDays(arrival_date, Math.floor(nights));
                return bookableRooms.filter(({ id }) =>
                    isRoomFree(holdingStays, id, arrival_date, departure),
                );
            };
            const values = await askBooking({
                values: { arrival_date: today, nights: 1, ...request },
                guests: allGuests.map((guest) => ({
                    value: guest.id,
                    label: localized(guest.name),
                })),
                rooms: (typed) =>
                    freeRooms(typed).map((room) => ({
                        value: room.id,
                        code: room.number,
                        label: joinFacts([room.number, localized(room.type), room.rate]),
                    })),
                check: (typed) => {
                    if (!isBookingRequest(typed)) return [];
                    const { error } = book(typed, holdingStays, today);
                    return error === undefined
                        ? []
                        : [{ field: 'room_id', message: stayRefusalTextOf(error) }];
                },
            });
            if (values === null || !isBookingRequest(values)) return;
            const outcome = book(values, holdingStays, today);
            if (outcome.error !== undefined) return;
            await change(() => reservations.create(outcome.result), t('Reservation made'));
        },

        async reschedule(id, place): Promise<void> {
            const stayData = data();
            const stay = stayData?.stays.find((stay) => stay.id === id);
            const room = stayData?.rooms.get(place.room_id);
            if (stayData === null || stay === undefined || room === undefined) return;
            const context = { stays: stayData.stays, room, today: todayIso() };
            const outcome = reschedule(stay, place, context);
            if (outcome.error !== undefined) {
                ctx.toast(stayRefusalTextOf(outcome.error), 'error');
                await reload();
                return;
            }
            await change(() => reservations.reschedule(stay.id, outcome.result), t('Stay changed'));
        },
    };
}
