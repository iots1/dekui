import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiClient } from '@dekui/desktop-shell';
import { createMockFetch } from '@dekui/desktop-shell/mock';

import { mockResources } from '../mock/index.ts';
import type { IRoom } from '../rooms/domain/models/room.model.ts';
import { byFloor } from '../rooms/domain/usecases/floor-plan.usecase.ts';
import { RoomRepository } from '../rooms/infrastructure/repositories/room.repository.ts';

const room = (number: string, floor: number): IRoom => ({
    id: number,
    number,
    floor,
    type_code: 'SINGLE',
    type: { th: 'เตียงเดี่ยว', en: 'Single' },
    rate: 1200,
    status: 'READY',
});

test('floors go from the ground up, and room 9 comes before room 10', () => {
    const rooms = [room('201', 2), room('10', 1), room('9', 1)];
    assert.deepEqual(
        byFloor(rooms).map(({ floor, rooms: own }) => [floor, own.map(({ number }) => number)]),
        [
            [1, ['9', '10']],
            [2, ['201']],
        ],
    );
});

test('the status of a room is stored, and nothing else of it changes', async () => {
    const saved = new Map<string, string>();
    const { type, ...columns } = room('101', 1);
    const rows = [{ ...columns, id: 'r1', type_th: type.th, type_en: type.en }];
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> => Promise.resolve(resource.type === 'rooms' ? rows : []),
    }));
    const storage = {
        getItem: (key: string): string | null => saved.get(key) ?? null,
        setItem: (key: string, value: string): void => {
            saved.set(key, value);
        },
    };
    const fetch = createMockFetch({ resources, storage, prefix: '', basePath: '/api' });
    const rooms = new RoomRepository({ api: new ApiClient({ baseUrl: '/api', fetch }) });
    await rooms.setStatus('r1', 'CLEANING');
    const [found] = await rooms.findAll();
    assert.deepEqual([found?.number, found?.status], ['101', 'CLEANING']);
});
