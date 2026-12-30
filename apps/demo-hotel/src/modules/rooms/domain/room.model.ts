import type { LocalizedText } from '@dekui/desktop-shell';

export type RoomTypeCode = 'SINGLE' | 'DOUBLE' | 'SUITE';
export type RoomStatus = 'READY' | 'CLEANING' | 'MAINTENANCE';

export interface Room {
    id: string;
    number: string;
    floor: number;
    /** Master data: the code, and its name in both languages. */
    type_code: RoomTypeCode;
    type: LocalizedText;
    /** Per night. */
    rate: number;
    status: RoomStatus;
}

/** Floors from the ground up, rooms in number order. */
export function byFloor(rooms: Room[]): { floor: number; rooms: Room[] }[] {
    const floors = [...new Set(rooms.map((room) => room.floor))].sort((a, b) => a - b);
    return floors.map((floor) => ({
        floor,
        rooms: rooms
            .filter((room) => room.floor === floor)
            .sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true })),
    }));
}
