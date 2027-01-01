import type { RoomRepository } from '../infrastructure/repositories/room.repository.ts';

export interface IRoomsServices {
    rooms: RoomRepository;
}
