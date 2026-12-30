/** /rooms */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

import type { IRoom } from '../domain/interfaces/room.interface.ts';
import type { RoomStatus } from '../domain/types/room-status.type.ts';
import { ROOMS_PATH } from './constants/rooms-path.constants.ts';

export class RoomService {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<IRoom[]> {
        return this.#api.findAll<IRoom>(ROOMS_PATH, { sort: 'number:asc' });
    }

    setStatus(id: string, status: RoomStatus): Promise<IRoom> {
        return this.#api.update<IRoom>(`${ROOMS_PATH}/${encodeURIComponent(id)}`, { status });
    }
}
