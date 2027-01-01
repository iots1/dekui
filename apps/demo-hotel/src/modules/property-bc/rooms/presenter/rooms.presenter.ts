import {
    localized,
    messageOf,
    openMenu,
    todayIso,
    type IMenuItem,
    type IPage,
    type IPageContext,
} from '@dekui/desktop-shell';

import { writeThenReload } from '../../../../shared/presenter/page-data.util.ts';
import { closeKey } from '../../../../shared/presenter/page-keys.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import { ROOMS_PERMISSIONS } from '../domain/constants/permissions.constants.ts';
import type { IRoomToday } from '../domain/interfaces/room-today.interface.ts';
import type { IRoom } from '../domain/models/room.model.ts';
import type { RoomStatus } from '../domain/types/room-status.type.ts';
import { byFloor } from '../domain/usecases/floor-plan.usecase.ts';
import type { IRoomDesk } from '../interfaces/room-desk.interface.ts';
import { t } from '../rooms.text.ts';
import { createRoomsView } from '../view/index.view.ts';
import { ROOM_STATE_LABELS } from './constants/room-state.constants.ts';
import { deskFailureTextOf, deskRefusalTextOf } from './desk-refusal.util.ts';
import { offeredRoomActions } from './offered-room-actions.util.ts';
import { createPlanReader } from './plan-reader.util.ts';
import type { RoomAction } from './types/room-action.type.ts';

export function createRoomsPresenter(ctx: IPageContext): IPage {
    const { rooms, roomDesk } = ctx.services;
    let plan: IRoomToday[] | null = null;

    const view = createRoomsView({ onOpen: (id) => openActions(id) });

    function render(roomPlan: IRoomToday[]): void {
        const entriesByRoomId = new Map(roomPlan.map((entry) => [entry.room.id, entry]));
        view.show(
            byFloor(roomPlan.map(({ room }) => room)).map(({ floor, rooms: floorRooms }) => ({
                floor,
                rooms: floorRooms.flatMap((room) => {
                    const entry = entriesByRoomId.get(room.id);
                    if (entry === undefined) return [];
                    return [
                        {
                            id: room.id,
                            number: room.number,
                            type: localized(room.type),
                            state: entry.state,
                            label: ROOM_STATE_LABELS[entry.state],
                            guest: localized(entry.guest),
                        },
                    ];
                }),
            })),
        );
    }

    const load = createPlanReader({
        read: () => roomDesk.findPlan(todayIso()),
        show: (next) => {
            plan = next;
            render(next);
            // The window held the keyboard while there were no rooms to give it to.
            if (document.activeElement === view.el.closest('.window')) view.focus();
        },
        onError: (error) => ctx.toast(messageOf(error), 'error'),
    });

    const find = (id: string | null): IRoomToday | null =>
        plan?.find(({ room }) => room.id === id) ?? null;

    /** Asks the desk for a check-in or a check-out, and says what came of it. */
    async function atDesk(
        id: string | null,
        ask: (roomId: string) => ReturnType<IRoomDesk['checkIn']>,
        { done, nobody }: { done: (room: IRoom) => string; nobody: string },
    ): Promise<void> {
        try {
            const outcome = id === null ? null : await ask(id);
            if (outcome === null) {
                ctx.toast(nobody);
                return;
            }
            if (outcome.error !== undefined) ctx.toast(deskRefusalTextOf(outcome.error), 'error');
            else ctx.toast(done(outcome.result), 'success');
            // After a refusal too: the screen must show what is really there.
            await load();
        } catch (error) {
            ctx.toast(deskFailureTextOf(error), 'error');
            // A refusal of the server: the screen must show what is really there.
            await load();
        }
    }

    const doCheckIn = (id: string | null): Promise<void> =>
        atDesk(id, (roomId) => roomDesk.checkIn(roomId, todayIso()), {
            done: () => t('Checked in'),
            nobody: t('Nobody is due in this room'),
        });

    const doCheckOut = (id: string | null): Promise<void> =>
        atDesk(id, (roomId) => roomDesk.checkOut(roomId, todayIso()), {
            done: ({ number }) => t('Checked out. Room {room} needs cleaning', { room: number }),
            nobody: t('Nobody is in this room'),
        });

    async function setStatus(id: string | null, status: RoomStatus): Promise<void> {
        const found = find(id);
        if (found === null) return;
        const { room } = found;
        await writeThenReload(
            ctx,
            () => rooms.setStatus(room.id, status),
            t('Room {room} updated', { room: room.number }),
            load,
        );
    }

    function openActions(id: string): void {
        const found = find(id);
        if (found === null) return;
        const { room } = found;
        const itemsByAction: Record<RoomAction, IMenuItem> = {
            'check-in': { title: t('Check in'), run: () => doCheckIn(id) },
            'check-out': { title: t('Check out'), run: () => doCheckOut(id) },
            'mark-ready': { title: t('Mark ready'), run: () => setStatus(id, 'READY') },
            'mark-for-cleaning': {
                title: t('Mark for cleaning'),
                run: () => setStatus(id, 'CLEANING'),
            },
            'close-for-maintenance': {
                title: t('Close for maintenance'),
                run: () => setStatus(id, 'MAINTENANCE'),
            },
            stays: {
                title: t('Reservations of this room'),
                run: (): void => {
                    const { route, params } = roomDesk.linkToStays(id);
                    ctx.workspace.open(route, params);
                },
            },
        };
        const items = offeredRoomActions(found, roomDesk.permissions, ctx.isAllowed).map(
            (action) => itemsByAction[action],
        );
        if (items.length === 0) return;
        void openMenu({ title: t('Room {room}', { room: room.number }), items });
    }

    return {
        el: view.el,
        keymap: [
            {
                keys: [KEYS.checkIn],
                label: t('Check in'),
                permission: roomDesk.permissions.checkIn,
                run: () => doCheckIn(view.current),
            },
            {
                keys: [KEYS.checkOut],
                label: t('Check out'),
                permission: roomDesk.permissions.checkOut,
                run: () => doCheckOut(view.current),
            },
            {
                keys: ['Alt+Y'],
                label: t('Mark ready'),
                permission: ROOMS_PERMISSIONS.markReady,
                run: () => setStatus(view.current, 'READY'),
            },
            closeKey(ctx),
        ],
        focusDefault: view.focus,
        onActivate: load,
    };
}
