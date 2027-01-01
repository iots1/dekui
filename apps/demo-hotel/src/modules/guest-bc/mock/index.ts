/** The tables of this context in the pretend backend, and what each one accepts. */
import { seedFrom, type IMockResource } from '@dekui/desktop-shell/mock';

import { GUESTS_PERMISSIONS } from '../guests/domain/constants/permissions.constants.ts';

export const mockResources: IMockResource[] = [
    {
        type: 'guests',
        columns: ['name_th', 'name_en', 'phone', 'email', 'address'],
        required: ['name_th', 'phone'],
        // How to reach a guest is for who may open their page. Elsewhere a guest is a name.
        withheld: { columns: ['phone', 'email', 'address'], unless: GUESTS_PERMISSIONS.list },
        seed: seedFrom('data/guests.json'),
        permissions: {
            read: GUESTS_PERMISSIONS.list,
            create: GUESTS_PERMISSIONS.create,
            update: GUESTS_PERMISSIONS.update,
            delete: GUESTS_PERMISSIONS.delete,
        },
    },
];
