/** The rooms and their stays, for the room plan: property-bc does not know appointment-bc. */
import { RESERVATIONS_PERMISSIONS } from '../../../modules/appointment-bc/reservations/domain/constants/permissions.constants.ts';
import { RESERVATIONS_ROUTES } from '../../../modules/appointment-bc/reservations/domain/constants/routes.constants.ts';
import type { IReservation } from '../../../modules/appointment-bc/reservations/domain/models/reservation.model.ts';
import {
    checkIn,
    checkOut,
} from '../../../modules/appointment-bc/reservations/domain/usecases/stay.usecase.ts';
import type { ReservationRepository } from '../../../modules/appointment-bc/reservations/infrastructure/repositories/reservation.repository.ts';
import type { GuestRepository } from '../../../modules/guest-bc/guests/infrastructure/repositories/guest.repository.ts';
import type { IRoomToday } from '../../../modules/property-bc/rooms/domain/interfaces/room-today.interface.ts';
import type { IRoom } from '../../../modules/property-bc/rooms/domain/models/room.model.ts';
import type { DeskRefusal } from '../../../modules/property-bc/rooms/domain/types/desk-refusal.type.ts';
import type { RoomRepository } from '../../../modules/property-bc/rooms/infrastructure/repositories/room.repository.ts';
import type { IRoomDeskPermissions } from '../../../modules/property-bc/rooms/interfaces/room-desk-permissions.interface.ts';
import type { IRoomDesk } from '../../../modules/property-bc/rooms/interfaces/room-desk.interface.ts';
import type { IPageLink } from '../../../shared/domain/interfaces/page-link.interface.ts';
import type { Outcome } from '../../../shared/domain/types/outcome.type.ts';
import { roomState } from '../domain/usecases/room-state.usecase.ts';

export class RoomDeskOperationsService implements IRoomDesk {
    readonly permissions: IRoomDeskPermissions = {
        checkIn: RESERVATIONS_PERMISSIONS.checkIn,
        checkOut: RESERVATIONS_PERMISSIONS.checkOut,
        staysPage: RESERVATIONS_PERMISSIONS.list,
    };
    readonly #rooms: RoomRepository;
    readonly #reservations: ReservationRepository;
    readonly #guests: GuestRepository;

    constructor(
        rooms: RoomRepository,
        reservations: ReservationRepository,
        guests: GuestRepository,
    ) {
        this.#rooms = rooms;
        this.#reservations = reservations;
        this.#guests = guests;
    }

    async findPlan(today: string): Promise<IRoomToday[]> {
        const [rooms, inHouse, due] = await Promise.all([
            this.#rooms.findAll(),
            this.#reservations.findInHouse(),
            this.#reservations.findDue(today),
        ]);
        const stays = [...inHouse, ...due];
        const states = rooms.map((room) => ({ room, ...roomState(room, stays, today) }));
        const guests = await this.#guests.findNamesByIds(
            states.flatMap(({ stay }) => (stay === undefined ? [] : [stay.guest_id])),
        );
        return states.map(({ room, state, stay }) => {
            if (stay === undefined) return { room, state, stay: null, guest: undefined };
            return {
                room,
                state,
                stay: stay.status === 'CHECKED_IN' ? 'IN_HOUSE' : 'DUE',
                guest: guests.find(({ id }) => id === stay.guest_id)?.name,
            };
        });
    }

    async checkIn(roomId: string, today: string): Promise<Outcome<IRoom, DeskRefusal> | null> {
        const found = await this.#find(roomId, today);
        if (found === null) return null;
        const { room, stay } = found;
        const outcome = checkIn(stay, room, today);
        if (outcome.error !== undefined) return outcome;
        await this.#reservations.setStatus(stay.id, outcome.result.status);
        return { result: room };
    }

    async checkOut(roomId: string, today: string): Promise<Outcome<IRoom, DeskRefusal> | null> {
        const found = await this.#find(roomId, today);
        if (found === null) return null;
        const outcome = checkOut(found.stay, found.room);
        if (outcome.error !== undefined) return outcome;
        await this.#reservations.checkOut(found.stay.id);
        return { result: outcome.result.room };
    }

    linkToStays(roomId: string): IPageLink {
        return { route: RESERVATIONS_ROUTES.room, params: { room: roomId } };
    }

    async #find(
        roomId: string,
        today: string,
    ): Promise<{ room: IRoom; stay: IReservation } | null> {
        const [rooms, stays] = await Promise.all([
            this.#rooms.findAll(),
            this.#reservations.findHoldingRoom(roomId),
        ]);
        const room = rooms.find(({ id }) => id === roomId);
        if (room === undefined) return null;
        const { stay } = roomState(room, stays, today);
        return stay === undefined ? null : { room, stay };
    }
}
