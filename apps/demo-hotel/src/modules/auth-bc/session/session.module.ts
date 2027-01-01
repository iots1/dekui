/** The signed-in user. It has no page: the server says who it is, and what they may do. */
import type { IAppModule } from '@dekui/desktop-shell';

import { SessionRepository } from './infrastructure/repositories/session.repository.ts';
import type { ISessionServices } from './interfaces/session-services.interface.ts';
import { askSignInAs } from './presenter/sign-in-as.presenter.ts';
import { t } from './session.text.ts';

declare module '@dekui/desktop-shell' {
    interface Services extends ISessionServices {}
}

const session: IAppModule = {
    id: 'session',
    services: (deps): ISessionServices => ({ sessions: new SessionRepository(deps) }),
    userMenu: (app) => [
        {
            id: 'session.sign-in-as',
            order: 10,
            title: t('Sign in as…'),
            // Imported at the top: while an import() is fetched, keys would go to the page.
            run: () => askSignInAs(app),
        },
    ],
};

export default session;
