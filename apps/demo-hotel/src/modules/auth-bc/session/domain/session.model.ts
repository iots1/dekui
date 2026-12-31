import {
    guardOf,
    isLocalizedText,
    isText,
    listOf,
    localized,
    type IUser,
} from '@dekui/desktop-shell';

import { DEMO_DEFAULT_USERNAME } from './constants/demo-session.constants.ts';
import type { ISession } from './interfaces/session.interface.ts';

/**
 * Every list is required: a user without `permissions` is offered everything, so a session that
 * came without it must be refused, not believed.
 */
export const isSession: (value: unknown) => value is ISession = guardOf<ISession>({
    id: isText,
    user_id: isText,
    username: isText,
    fullname: isLocalizedText,
    roles: listOf(isText),
    permissions: listOf(isText),
    conditional_permissions: listOf(isText),
});

/** The demo user that was chosen; the front desk when none was, or the choice is gone. */
export const demoSessionOf = (
    sessions: ISession[],
    chosenId: string | null,
): ISession | undefined =>
    sessions.find(({ id }) => id === chosenId) ??
    sessions.find(({ username }) => username === DEMO_DEFAULT_USERNAME);

/** The user the desktop is started for. */
export const userOf = (session: ISession): IUser => ({
    id: session.user_id,
    fullname: localized(session.fullname),
    roles: session.roles,
    permissions: session.permissions,
    conditional_permissions: session.conditional_permissions,
});
