/** /rooms */
import type { ApiClient, ServiceDeps } from '@dekui/desktop-shell';

import type { Room, RoomStatus } from '../domain/room.model.ts';

export class RoomService {
    readonly #api: ApiClient;

    constructor({ api }: ServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<Room[]> {
        return this.#api.findAll<Room>('/rooms', { sort: 'number:asc' });
    }

    setStatus(id: string, status: RoomStatus): Promise<Room> {
        return this.#api.update<Room>(`/rooms/${encodeURIComponent(id)}`, { status });
    }
}
