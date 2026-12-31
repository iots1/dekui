/** The tables of this context in the pretend backend, and what each one accepts. */
import { seedFrom, type IMockResource } from '@dekui/desktop-shell';

export const mockResources: IMockResource[] = [
    {
        type: 'guests',
        columns: ['name_th', 'name_en', 'phone', 'email', 'address'],
        required: ['name_th', 'phone'],
        seed: seedFrom('data/guests.json'),
    },
];
