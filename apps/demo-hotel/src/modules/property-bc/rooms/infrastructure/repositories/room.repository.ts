/** /rooms */
import type { ApiClient, IReadOptions, IServiceDeps } from '@dekui/desktop-shell';

import { isRoom, type IRoom } from '../../domain/models/room.model.ts';
import type { RoomStatus } from '../../domain/types/room-status.type.ts';
import { ROOMS_PATH } from '../constants/rooms-path.constants.ts';
import type { IRoomStatusDTO } from '../dto/room-status.dto.ts';

export class RoomRepository {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(options: IReadOptions = {}): Promise<IRoom[]> {
        return this.#api.findAll(ROOMS_PATH, isRoom, { sort: 'number:asc' }, options);
    }

    setStatus(id: string, status: RoomStatus): Promise<IRoom> {
        const path = `${ROOMS_PATH}/${encodeURIComponent(id)}`;
        const dto: IRoomStatusDTO = { status };
        return this.#api.update(path, isRoom, dto);
    }
}
