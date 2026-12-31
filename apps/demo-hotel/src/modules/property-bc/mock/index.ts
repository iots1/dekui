/** The tables of this context in the pretend backend, and what each one accepts. */
import { seedFrom, type IMockResource } from '@dekui/desktop-shell';

export const mockResources: IMockResource[] = [
    {
        type: 'rooms',
        columns: ['number', 'floor', 'type_code', 'type_th', 'type_en', 'rate', 'status'],
        required: ['number', 'status'],
        unique: ['number'],
        seed: seedFrom('data/rooms.json'),
    },
];
