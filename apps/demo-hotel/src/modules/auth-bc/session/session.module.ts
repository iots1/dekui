/** The signed-in user. It has no page: the server says who it is, and what they may do. */
import type { IAppModule } from '@dekui/desktop-shell';

import { SessionService } from './api/session.service.ts';
import type { ISessionServices } from './interfaces/session-services.interface.ts';

declare module '@dekui/desktop-shell' {
    interface Services extends ISessionServices {}
}

const session: IAppModule = {
    id: 'session',
    services: (deps): ISessionServices => ({ sessions: new SessionService(deps) }),
};

export default session;
