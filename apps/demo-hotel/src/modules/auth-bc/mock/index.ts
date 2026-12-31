/** The tables of this context in the pretend backend, and what each one accepts. */
import { MOCK_ANYONE, seedFrom, type IMockResource } from '@dekui/desktop-shell';

export const mockResources: IMockResource[] = [
    {
        type: 'sessions',
        columns: [
            'user_id',
            'username',
            'fullname_th',
            'fullname_en',
            'roles',
            'permissions',
            'conditional_permissions',
        ],
        required: ['user_id', 'username', 'roles', 'permissions', 'conditional_permissions'],
        unique: ['user_id', 'username'],
        seed: seedFrom('data/sessions.json'),
        // Read before anybody is signed in: it is how the application learns who is.
        permissions: { read: MOCK_ANYONE },
    },
];
