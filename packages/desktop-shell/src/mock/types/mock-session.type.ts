import type { IUser } from '../../core/interfaces/user.interface.ts';

/** What the pretend backend reads of whoever is asking. */
export type MockSession = Pick<IUser, 'permissions' | 'conditional_permissions'>;
