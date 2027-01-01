import { ApiClient, h, locale, messageOf, startDesktop, type IUser } from '@dekui/desktop-shell';
import { createIdbFiles, createMockFetch } from '@dekui/desktop-shell/mock';

import { hotelTables } from '../mock/index.ts';
import { APP_ID } from './constants/app.constants.ts';
import { MOCK_DATA_VERSION } from './constants/mock.constants.ts';
import {
    demoSessionOf,
    userOf,
} from './modules/auth-bc/session/domain/usecases/demo-session.usecase.ts';
import { SessionRepository } from './modules/auth-bc/session/infrastructure/repositories/session.repository.ts';
import { createSessionChoiceStore } from './modules/auth-bc/session/infrastructure/session-choice.store.ts';
import { t } from './modules/auth-bc/session/session.text.ts';
import { modules } from './registry.config.ts';

const root = document.getElementById('app');
if (root === null) throw new Error('index.html has no #app');

/** Who the mock is asked by: nobody until the session has been read. */
const signedIn: { user?: IUser } = {};

// For a real backend, give its address as `baseUrl` and
// `fetch: (url, init) => window.fetch(url, init)`, then delete each mock/ and the line of
// `@dekui/desktop-shell/mock` in index.html.
const api = new ApiClient({
    baseUrl: '/api',
    fetch: createMockFetch({
        resources: hotelTables,
        storage: window.localStorage,
        files: createIdbFiles(`${APP_ID}.files`),
        prefix: `${APP_ID}.mock.`,
        version: MOCK_DATA_VERSION,
        basePath: '/api',
        session: () => signedIn.user,
    }),
});

/** Read before anything is drawn: what the desktop offers depends on who is signed in. */
async function signedInUser(): Promise<IUser> {
    // The modules' services are built with the desktop, which needs the user first. This one is
    // for this one question, and keeps nothing.
    const sessions = await new SessionRepository({ api }).findAll();
    const chosenId = createSessionChoiceStore(window.localStorage, APP_ID).load();
    const session = demoSessionOf(sessions, chosenId);
    if (session === undefined) throw new Error(t('No demo user to sign in as'));
    return userOf(session);
}

// Without a session the application does not start: a user with no permissions list would be
// offered everything.
const user = await signedInUser().catch((error: unknown) => {
    const text = t(
        'Cannot start: who is signed in could not be read. {reason}. Press F5 to try again.',
        {
            reason: messageOf(error),
        },
    );
    document.documentElement.lang = locale;
    root.replaceChildren(h('p', { role: 'alert' }, text));
    throw error;
});
signedIn.user = user;

await startDesktop({
    root,
    id: APP_ID,
    name: t('Hotel Desk'),
    user,
    modules,
    api,
});
