/** /rooms */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

import type { IRoom } from '../domain/interfaces/room.interface.ts';
import { isRoom } from '../domain/room.model.ts';
import type { RoomStatus } from '../domain/types/room-status.type.ts';
import { ROOMS_PATH } from './constants/rooms-path.constants.ts';

export class RoomService {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<IRoom[]> {
        return this.#api.findAll(ROOMS_PATH, isRoom, { sort: 'number:asc' });
    }

    setStatus(id: string, status: RoomStatus): Promise<IRoom> {
        const path = `${ROOMS_PATH}/${encodeURIComponent(id)}`;
        return this.#api.update(path, isRoom, { status });
    }
}
