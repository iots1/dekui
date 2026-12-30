import type { IRoom } from './interfaces/room.interface.ts';

/** Floors from the ground up, rooms in number order. */
export function byFloor(rooms: IRoom[]): { floor: number; rooms: IRoom[] }[] {
    const floors = [...new Set(rooms.map((room) => room.floor))].sort((a, b) => a - b);
    return floors.map((floor) => ({
        floor,
        rooms: rooms
            .filter((room) => room.floor === floor)
            .sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true })),
    }));
}
