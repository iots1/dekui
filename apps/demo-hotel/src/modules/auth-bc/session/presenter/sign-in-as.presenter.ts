/**
 * "Sign in as…": the demo has no login page, so this picks one of its users and starts again. A
 * real application signs in on the server, and has none of this.
 */
import { joinFacts, localized, messageOf, openMenu, type IApp } from '@dekui/desktop-shell';

import { createSessionChoiceStore } from '../api/session-choice.store.ts';
import type { ISession } from '../domain/interfaces/session.interface.ts';
import { t } from '../session.text.ts';

export async function askSignInAs(app: IApp): Promise<void> {
    let sessions: ISession[];
    try {
        sessions = await app.services.sessions.findAll();
    } catch (error) {
        app.toast(messageOf(error), 'error');
        return;
    }
    const choose = ({ id, user_id }: ISession): void => {
        if (user_id === app.user.id) return;
        createSessionChoiceStore(window.localStorage, app.id).save(id);
        // Who may do what is read once, when the application starts.
        location.reload();
    };
    await openMenu({
        title: t('Sign in as…'),
        items: sessions.map((session) => {
            const name = localized(session.fullname);
            return {
                title: session.user_id === app.user.id ? joinFacts([name, t('In use')]) : name,
                run: (): void => choose(session),
            };
        }),
    });
}
