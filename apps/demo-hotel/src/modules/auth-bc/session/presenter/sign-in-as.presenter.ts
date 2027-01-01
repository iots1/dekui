/**
 * "Sign in as…": the demo has no login page, so this picks one of its users and starts again. A
 * real application signs in on the server, and has none of this.
 */
import { joinFacts, localized, openMenu, type IApp, type IMenuItem } from '@dekui/desktop-shell';

import type { ISession } from '../domain/models/session.model.ts';
import { createSessionChoiceStore } from '../infrastructure/session-choice.store.ts';
import { t } from '../session.text.ts';

export function askSignInAs(app: IApp): Promise<void> {
    const choose = ({ id, user_id }: ISession): void => {
        if (user_id === app.user.id) return;
        createSessionChoiceStore(window.localStorage, app.id).save(id);
        // Who may do what is read once, when the application starts.
        location.reload();
    };
    const itemOf = (session: ISession): IMenuItem => {
        const name = localized(session.fullname);
        return {
            title: session.user_id === app.user.id ? joinFacts([name, t('In use')]) : name,
            run: (): void => choose(session),
        };
    };
    // Opened before the sessions are read: what is typed meanwhile stays in the menu.
    return openMenu({
        title: t('Sign in as…'),
        items: app.services.sessions.findAll().then((sessions) => sessions.map(itemOf)),
    });
}
