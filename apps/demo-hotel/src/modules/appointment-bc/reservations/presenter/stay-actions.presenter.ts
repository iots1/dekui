/** What the list and the calendar both do to stays. */
import {
    addDays,
    joinFacts,
    localized,
    messageOf,
    todayIso,
    type ILookupItem,
    type IPageContext,
} from '@dekui/desktop-shell';

import { createHeldRead } from '../../../../shared/presenter/held-read.util.ts';
import { readAgainOnRefusal } from '../../../../shared/presenter/page-data.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { GUEST_PICK_LIMIT } from '../../../guest-bc/guests/domain/constants/pick.constants.ts';
import type { IGuestName } from '../../../guest-bc/guests/domain/interfaces/guest-name.interface.ts';
import type { IRoom } from '../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import { writeCheckOut } from '../domain/check-out.usecase.ts';
import type { IBookingRequest } from '../domain/interfaces/booking-request.interface.ts';
import type { IReservation } from '../domain/interfaces/reservation.interface.ts';
import { isBookingRequest, isRoomFree } from '../domain/reservation.model.ts';
import { book, cancel, checkIn, checkOut } from '../domain/stay.usecase.ts';
import { t } from '../reservations.text.ts';
import { askBooking } from '../view/components/reservation-dialog.component.ts';
import { readBookingChoices } from './booking-choices.util.ts';
import { createBookingSave } from './booking-save.util.ts';
import type { IBookingChoices } from './interfaces/booking-choices.interface.ts';
import type { IStayActionsDeps } from './interfaces/stay-actions-deps.interface.ts';
import type { IStayActions } from './interfaces/stay-actions.interface.ts';
import { checkMove } from './stay-move.util.ts';
import { stayRefusalTextOf } from './stay-refusal.util.ts';

const guestItemOf = ({ id, name }: IGuestName): ILookupItem => ({ id, label: localized(name) });

export function createStayActions(
    ctx: IPageContext,
    { data, reload }: IStayActionsDeps,
): IStayActions {
    const { reservations, rooms, guests } = ctx.services;
    const reading = createHeldRead();

    async function findGuests(keyword: string): Promise<ILookupItem[]> {
        try {
            return (await guests.search(keyword, GUEST_PICK_LIMIT)).map(guestItemOf);
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
            return [];
        }
    }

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
            await change(
                async () => {
                    const { error } = await writeCheckOut(outcome.result, { reservations, rooms });
                    if (error !== undefined) throw new Error(stayRefusalTextOf(error));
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
            // The form offers any night: more stays than a page may have read.
            let choices: IBookingChoices | undefined;
            try {
                const services = { reservations, guests };
                const held = await reading(() => readBookingChoices(request.guest_id, services));
                choices = held?.value;
            } catch (error) {
                ctx.toast(messageOf(error), 'error');
                return;
            }
            if (choices === undefined) return;
            const { holdingStays, guest } = choices;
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
            const booked = await askBooking(
                {
                    values: { arrival_date: today, nights: 1, ...request },
                    findGuests,
                    guest: guest === undefined ? undefined : guestItemOf(guest),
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
                },
                readAgainOnRefusal(
                    createBookingSave({ reservations, stays: holdingStays, today }),
                    reload,
                ),
            );
            if (booked === null) return;
            ctx.toast(t('Reservation made'), 'success');
            await reload();
        },

        async reschedule(id, place): Promise<void> {
            const room = data()?.rooms.get(place.room_id);
            if (room === undefined) {
                await reload();
                return;
            }
            let outcome: Awaited<ReturnType<typeof checkMove>>;
            try {
                outcome = await checkMove(id, place, { reservations, room, today: todayIso() });
            } catch (error) {
                ctx.toast(messageOf(error), 'error');
                await reload();
                return;
            }
            // Gone meanwhile, or moved by another: the calendar shows where the stays are now.
            if (outcome === undefined || outcome.error !== undefined) {
                if (outcome !== undefined) ctx.toast(stayRefusalTextOf(outcome.error), 'error');
                await reload();
                return;
            }
            const { result } = outcome;
            await change(() => reservations.reschedule(result.id, result), t('Stay changed'));
        },
    };
}
