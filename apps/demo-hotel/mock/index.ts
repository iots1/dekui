/** The pretend backend of this application: its tables, and what each one accepts. */
import { seedFrom, todayIso, type MockResource } from '@dekui/desktop-shell';

import { onToday, type SeedStay } from './seed.util.ts';

const reservations = seedFrom('data/reservations.json');

export const mockResources: MockResource[] = [
    {
        type: 'guests',
        columns: ['name_th', 'name_en', 'phone', 'email'],
        required: ['name_th', 'phone'],
        seed: seedFrom('data/guests.json'),
    },
    {
        type: 'rooms',
        columns: ['number', 'floor', 'type_code', 'type_th', 'type_en', 'rate', 'status'],
        required: ['number', 'status'],
        unique: ['number'],
        seed: seedFrom('data/rooms.json'),
    },
    {
        type: 'reservations',
        columns: ['guest_id', 'room_id', 'arrival_date', 'departure_date', 'status'],
        required: ['guest_id', 'room_id', 'arrival_date', 'departure_date', 'status'],
        // A file of this application, not something a user can change.
        seed: async () => onToday((await reservations()) as SeedStay[], todayIso()),
    },
];
