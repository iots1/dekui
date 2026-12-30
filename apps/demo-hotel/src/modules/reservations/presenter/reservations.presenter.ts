import {
    addDays,
    localized,
    messageOf,
    openMenu,
    todayIso,
    type MenuItem,
    type Page,
    type PageContext,
} from '@dekui/desktop-shell';

import type { Guest } from '../../guests/domain/guest.model.ts';
import type { Room } from '../../rooms/domain/room.model.ts';
import {
    isRoomFree,
    nightsOf,
    STATUS_LABELS,
    staysOf,
    type Reservation,
    type StayView,
} from '../domain/reservation.model.ts';
import { book, cancel, checkIn, checkOut, type BookingRequest } from '../domain/stay.usecase.ts';
import { t } from '../reservations.text.ts';
import { askBooking } from '../view/reservation-dialog.component.ts';
import { createReservationsView, type ReservationRow } from '../view/reservations.view.ts';

interface Data {
    stays: Reservation[];
    guests: Map<string, Guest>;
    rooms: Map<string, Room>;
}

const byId = <Item extends { id: string }>(items: Item[]): Map<string, Item> =>
    new Map(items.map((item) => [item.id, item]));

export function createReservationsPresenter(ctx: PageContext): Page {
    const { reservations, guests, rooms } = ctx.services;
    // Opened for one guest or one room, the list starts with everything about them.
    const { guest: ofGuest, room: ofRoom } = ctx.params;
    const isNarrowed = ofGuest !== undefined || ofRoom !== undefined;
    const start: StayView = isNarrowed ? 'all' : 'arrivals';
    let data: Data | null = null;

    const view = createReservationsView({
        filter: start,
        onFilter: () => render({ reset: true }),
        onOpen: (row) => openActions(row),
        onAdd: () => void add(),
    });

    function toRow(stay: Reservation, { guests: who, rooms: where }: Data): ReservationRow {
        return {
            id: stay.id,
            guest: localized(who.get(stay.guest_id)?.name),
            room: where.get(stay.room_id)?.number ?? '?',
            arrival_date: stay.arrival_date,
            departure_date: stay.departure_date,
            nights: nightsOf(stay),
            status: STATUS_LABELS[stay.status],
        };
    }

    function render(options?: { reset?: boolean }): void {
        const known = data;
        if (known === null) return;
        const needle = view.keyword.trim().toLowerCase();
        const rows = staysOf(known.stays, view.filter, todayIso())
            .filter((s) => ofGuest === undefined || s.guest_id === ofGuest)
            .filter((s) => ofRoom === undefined || s.room_id === ofRoom)
            .sort((a, b) => a.arrival_date.localeCompare(b.arrival_date))
            .map((stay) => toRow(stay, known))
            .filter((row) => `${row.guest}\n${row.room}`.toLowerCase().includes(needle));
        view.show(rows, options);
    }

    async function load(): Promise<void> {
        view.grid.showLoading();
        try {
            const [stays, people, places] = await Promise.all([
                reservations.findAll(),
                guests.findAll(),
                rooms.findAll(),
            ]);
            data = { stays, guests: byId(people), rooms: byId(places) };
            const who = ofGuest === undefined ? undefined : data.guests.get(ofGuest);
            const number = ofRoom === undefined ? undefined : data.rooms.get(ofRoom)?.number;
            if (who !== undefined) {
                ctx.setTitle(t('Reservations of {name}', { name: localized(who.name) }));
            }
            if (number !== undefined) {
                ctx.setTitle(t('Reservations of room {room}', { room: number }));
            }
            render();
        } catch (error) {
            const message = messageOf(error);
            if (!view.grid.showLoadError(message, () => void load())) ctx.toast(message, 'error');
        }
    }

    /** Writes, then reads the lists again. */
    async function change(write: () => Promise<unknown>, done: string): Promise<void> {
        try {
            await write();
            ctx.toast(done, 'success');
            await load();
        } catch (error) {
            ctx.toast(messageOf(error), 'error');
        }
    }

    const stayOf = (row: ReservationRow | null): Reservation | undefined =>
        data?.stays.find((stay) => stay.id === row?.id);

    async function doCheckIn(row: ReservationRow | null): Promise<void> {
        const stay = stayOf(row);
        const room = stay === undefined ? undefined : data?.rooms.get(stay.room_id);
        if (stay === undefined || room === undefined) return;
        const outcome = checkIn(stay, room, todayIso());
        if (outcome.error !== undefined) {
            ctx.toast(outcome.error, 'error');
            return;
        }
        await change(() => reservations.setStatus(stay.id, outcome.result.status), t('Checked in'));
    }

    async function doCheckOut(row: ReservationRow | null): Promise<void> {
        const stay = stayOf(row);
        const room = stay === undefined ? undefined : data?.rooms.get(stay.room_id);
        if (stay === undefined || room === undefined) return;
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
    }

    async function doCancel(row: ReservationRow | null): Promise<void> {
        const stay = stayOf(row);
        if (row === null || stay === undefined) return;
        const outcome = cancel(stay);
        if (outcome.error !== undefined) {
            ctx.toast(outcome.error, 'error');
            return;
        }
        const ok = await ctx.dialog({
            title: t('Cancel this reservation?'),
            body: t('{guest}, room {room}', { guest: row.guest, room: row.room }),
            actions: [
                { label: t('Cancel reservation'), value: true, key: 'Y' },
                { label: t('Keep it'), value: null, key: 'B', primary: true },
            ],
        });
        if (ok === true) {
            await change(
                () => reservations.setStatus(stay.id, outcome.result.status),
                t('Reservation cancelled'),
            );
        }
    }

    function openActions(row: ReservationRow): void {
        const stay = stayOf(row);
        const items: MenuItem[] = [];
        if (stay?.status === 'BOOKED') {
            items.push({ title: t('Check in'), run: () => doCheckIn(row) });
            items.push({ title: t('Cancel reservation'), run: () => doCancel(row) });
        }
        if (stay?.status === 'CHECKED_IN') {
            items.push({ title: t('Check out'), run: () => doCheckOut(row) });
        }
        if (items.length === 0) {
            ctx.toast(t('This stay is {status}', { status: row.status.toLowerCase() }));
            return;
        }
        const title = t('{guest}, room {room}', { guest: row.guest, room: row.room });
        void openMenu({ title, items });
    }

    async function add(): Promise<void> {
        const known = data;
        if (known === null) return;
        const today = todayIso();
        const freeRooms = ({ arrival_date, nights }: Partial<BookingRequest>): Room[] => {
            const all = [...known.rooms.values()].filter((room) => room.status !== 'MAINTENANCE');
            if (arrival_date === undefined || nights === undefined || !(nights >= 1)) return all;
            const departure = addDays(arrival_date, Math.floor(nights));
            return all.filter((room) => isRoomFree(known.stays, room.id, arrival_date, departure));
        };
        const request: Partial<BookingRequest> = { arrival_date: today, nights: 1 };
        if (ofGuest !== undefined) request.guest_id = ofGuest;
        if (ofRoom !== undefined) request.room_id = ofRoom;

        let draft: ReturnType<typeof book> | null = null;
        const values = await askBooking({
            values: request,
            guests: [...known.guests.values()].map((g) => ({
                value: g.id,
                label: localized(g.name),
            })),
            rooms: (typed) =>
                freeRooms(typed).map((room) => ({
                    value: room.id,
                    code: room.number,
                    label: `${room.number} · ${localized(room.type)} · ${room.rate}`,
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
    }

    const current = (): ReservationRow | null => view.grid.current;

    return {
        el: view.el,
        keymap: [
            { keys: ['Alt+A', 'Enter'], label: t('New reservation'), run: add },
            { keys: ['Alt+I'], label: t('Check in'), run: () => doCheckIn(current()) },
            { keys: ['Alt+U'], label: t('Check out'), run: () => doCheckOut(current()) },
            { keys: ['Alt+X'], label: t('Cancel stay'), run: () => doCancel(current()) },
            { keys: ['Alt+V'], label: t('Change view'), run: view.focusFilter },
            { keys: ['Alt+R'], label: t('Sort'), run: view.grid.openSortMenu },
            { keys: ['PageDown'], label: t('Next page'), run: (): void => view.grid.turn(1) },
            { keys: ['PageUp'], label: t('Previous page'), run: (): void => view.grid.turn(-1) },
            { keys: ['Escape'], label: t('Close'), run: () => ctx.workspace.close(ctx.win) },
        ],
        focusDefault: view.focus,
        onActivate: load,
    };
}
