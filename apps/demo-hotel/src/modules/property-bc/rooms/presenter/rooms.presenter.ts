import {
    localized,
    messageOf,
    openMenu,
    todayIso,
    type MenuItem,
    type Page,
    type PageContext,
} from '@dekui/desktop-shell';

import type { Reservation } from '../../../appointment-bc/reservations/domain/reservation.model.ts';
import { checkIn, checkOut } from '../../../appointment-bc/reservations/domain/stay.usecase.ts';
import type { Guest } from '../../../guest-bc/guests/domain/guest.model.ts';
import { ROOM_STATE_LABELS, roomState } from '../domain/room-state.model.ts';
import { byFloor, type Room, type RoomStatus } from '../domain/room.model.ts';
import { t } from '../rooms.text.ts';
import { createRoomsView } from '../view/index.view.ts';

interface Data {
    rooms: Room[];
    stays: Reservation[];
    guests: Guest[];
}

export function createRoomsPresenter(ctx: PageContext): Page {
    const { rooms, reservations, guests } = ctx.services;
    let data: Data | null = null;

    const view = createRoomsView({ onOpen: (id) => openActions(id) });

    function render({ rooms: list, stays, guests: people }: Data): void {
        const today = todayIso();
        view.show(
            byFloor(list).map(({ floor, rooms: own }) => ({
                floor,
                rooms: own.map((room) => {
                    const { state, stay } = roomState(room, stays, today);
                    return {
                        id: room.id,
                        number: room.number,
                        type: localized(room.type),
                        state,
                        label: ROOM_STATE_LABELS[state],
                        guest: localized(people.find((g) => g.id === stay?.guest_id)?.name),
                    };
                }),
            })),
        );
    }

    async function load(): Promise<void> {
        try {
            const [list, stays, people] = await Promise.all([
                rooms.findAll(),
                reservations.findAll(),
                guests.findAll(),
            ]);
            data = { rooms: list, stays, guests: people };
            render(data);
            // The window held the keyboard while there were no rooms to give it to.
            if (document.activeElement === view.el.closest('.window')) view.focus();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
    }

    /** Writes, then reads the plan again. */
    async function change(write: () => Promise<unknown>, done: string): Promise<void> {
        try {
            await write();
            ctx.toast(done, 'success');
            await load();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
    }

    function find(id: string | null): { room: Room; stay: Reservation | undefined } | null {
        const room = data?.rooms.find((r) => r.id === id);
        if (room === undefined || data === null) return null;
        return { room, stay: roomState(room, data.stays, todayIso()).stay };
    }

    async function doCheckIn(id: string | null): Promise<void> {
        const found = find(id);
        if (found?.stay === undefined) {
            ctx.toast(t('Nobody is due in this room'));
            return;
        }
        const outcome = checkIn(found.stay, found.room, todayIso());
        if (outcome.error !== undefined) {
            ctx.toast(outcome.error, 'error');
            return;
        }
        const { id: stayId } = found.stay;
        await change(() => reservations.setStatus(stayId, outcome.result.status), t('Checked in'));
    }

    async function doCheckOut(id: string | null): Promise<void> {
        const found = find(id);
        if (found?.stay === undefined) {
            ctx.toast(t('Nobody is in this room'));
            return;
        }
        const outcome = checkOut(found.stay, found.room);
        if (outcome.error !== undefined) {
            ctx.toast(outcome.error, 'error');
            return;
        }
        const { result } = outcome;
        await change(
            async () => {
                await reservations.setStatus(result.stay.id, result.stay.status);
                await rooms.setStatus(result.room.id, result.room.status);
            },
            t('Checked out. Room {room} needs cleaning', { room: found.room.number }),
        );
    }

    async function setStatus(id: string | null, status: RoomStatus): Promise<void> {
        const found = find(id);
        if (found === null) return;
        const { room } = found;
        await change(
            () => rooms.setStatus(room.id, status),
            t('Room {room} updated', { room: room.number }),
        );
    }

    function openActions(id: string): void {
        const found = find(id);
        if (found === null) return;
        const { room, stay } = found;
        const items: MenuItem[] = [];
        if (stay?.status === 'BOOKED') {
            items.push({ title: t('Check in'), run: () => doCheckIn(id) });
        }
        if (stay?.status === 'CHECKED_IN') {
            items.push({ title: t('Check out'), run: () => doCheckOut(id) });
        }
        if (room.status !== 'READY') {
            items.push({ title: t('Mark ready'), run: () => setStatus(id, 'READY') });
        }
        if (room.status !== 'CLEANING') {
            items.push({ title: t('Mark for cleaning'), run: () => setStatus(id, 'CLEANING') });
        }
        if (room.status !== 'MAINTENANCE' && stay === undefined) {
            const run = (): Promise<void> => setStatus(id, 'MAINTENANCE');
            items.push({ title: t('Close for maintenance'), run });
        }
        items.push({
            title: t('Reservations of this room'),
            run: () => ctx.workspace.open('reservations.room', { room: id }),
        });
        void openMenu({ title: t('Room {room}', { room: room.number }), items });
    }

    return {
        el: view.el,
        keymap: [
            { keys: ['Alt+I'], label: t('Check in'), run: () => doCheckIn(view.current) },
            { keys: ['Alt+U'], label: t('Check out'), run: () => doCheckOut(view.current) },
            {
                keys: ['Alt+Y'],
                label: t('Mark ready'),
                run: () => setStatus(view.current, 'READY'),
            },
            { keys: ['Escape'], label: t('Close'), run: () => ctx.workspace.close(ctx.win) },
        ],
        focusDefault: view.focus,
        onActivate: load,
    };
}
