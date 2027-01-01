import { localized, type IUser } from '@dekui/desktop-shell';

import { DEMO_DEFAULT_USERNAME } from '../constants/demo-session.constants.ts';
import type { ISession } from '../models/session.model.ts';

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
