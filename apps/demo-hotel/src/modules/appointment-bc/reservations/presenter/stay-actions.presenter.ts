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
import type { IRoom } from '../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { IBookingRequest } from '../domain/interfaces/booking-request.interface.ts';
import type { IReservation } from '../domain/interfaces/reservation.interface.ts';
import { isRoomFree } from '../domain/reservation.model.ts';
import { book, cancel, checkIn, checkOut, reschedule } from '../domain/stay.usecase.ts';
import { t } from '../reservations.text.ts';
import { askBooking } from '../view/components/reservation-dialog.component.ts';
import type { IStayActionsDeps } from './interfaces/stay-actions-deps.interface.ts';
import type { IStayActions } from './interfaces/stay-actions.interface.ts';
import type { IStayData } from './interfaces/stay-data.interface.ts';

const byId = <Item extends { id: string }>(items: Item[]): Map<string, Item> =>
    new Map(items.map((item) => [item.id, item]));

export async function readStayData(ctx: IPageContext): Promise<IStayData> {
    const [stays, guests, rooms] = await Promise.all([
        ctx.services.reservations.findAll(),
        ctx.services.guests.findAll(),
        ctx.services.rooms.findAll(),
    ]);
    return { stays, guests: byId(guests), rooms: byId(rooms) };
}

export function createStayActions(
    ctx: IPageContext,
    { data, reload }: IStayActionsDeps,
): IStayActions {
    const { reservations, rooms } = ctx.services;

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
        const known = data();
        const stay = known?.stays.find((s) => s.id === id);
        const room = stay === undefined ? undefined : known?.rooms.get(stay.room_id);
        return stay === undefined || room === undefined ? null : { stay, room };
    }

    return {
        async checkIn(id): Promise<void> {
            const found = find(id);
            if (found === null) return;
            const { stay, room } = found;
            const outcome = checkIn(stay, room, todayIso());
            if (outcome.error !== undefined) {
                ctx.toast(outcome.error, 'error');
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
                ctx.toast(outcome.error, 'error');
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
                ctx.toast(outcome.error, 'error');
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
            const known = data();
            if (known === null) return;
            const today = todayIso();
            const freeRooms = ({ arrival_date, nights }: Partial<IBookingRequest>): IRoom[] => {
                const all = [...known.rooms.values()].filter((r) => r.status !== 'MAINTENANCE');
                if (arrival_date === undefined || nights === undefined || !(nights >= 1)) {
                    return all;
                }
                const departure = addDays(arrival_date, Math.floor(nights));
                return all.filter((r) => isRoomFree(known.stays, r.id, arrival_date, departure));
            };
            let draft: ReturnType<typeof book> | null = null;
            const values = await askBooking({
                values: { arrival_date: today, nights: 1, ...request },
                guests: [...known.guests.values()].map((g) => ({
                    value: g.id,
                    label: localized(g.name),
                })),
                rooms: (typed) =>
                    freeRooms(typed).map((room) => ({
                        value: room.id,
                        code: room.number,
                        label: joinFacts([room.number, localized(room.type), room.rate]),
                    })),
                check: (typed) => {
                    const { guest_id, room_id, arrival_date, nights } = typed;
                    if (
                        guest_id === undefined ||
                        room_id === undefined ||
                        arrival_date === undefined ||
                        nights === undefined
                    ) {
                        return [];
                    }
                    draft = book({ guest_id, room_id, arrival_date, nights }, known.stays, today);
                    return draft.error === undefined
                        ? []
                        : [{ field: 'room_id', message: draft.error }];
                },
            });
            // Set by check(), which the dialog runs before it closes.
            const outcome = draft as ReturnType<typeof book> | null;
            if (values === null || outcome === null || outcome.error !== undefined) return;
            await change(() => reservations.create(outcome.result), t('Reservation made'));
        },

        async reschedule(id, place): Promise<void> {
            const known = data();
            const stay = known?.stays.find((s) => s.id === id);
            const room = known?.rooms.get(place.room_id);
            if (known === null || stay === undefined || room === undefined) return;
            const context = { stays: known.stays, room, today: todayIso() };
            const outcome = reschedule(stay, place, context);
            if (outcome.error !== undefined) {
                ctx.toast(outcome.error, 'error');
                await reload();
                return;
            }
            await change(() => reservations.reschedule(stay.id, outcome.result), t('Stay changed'));
        },
    };
}
