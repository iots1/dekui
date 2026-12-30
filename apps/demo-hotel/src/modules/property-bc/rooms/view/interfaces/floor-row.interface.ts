import type { IRoomTile } from './room-tile.interface.ts';

export interface IFloorRow {
    floor: number;
    rooms: IRoomTile[];
}
