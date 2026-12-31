/** Which demo user was chosen, kept in this browser: a stand-in for being signed in. */
import { SESSION_CHOICE_KEY } from './constants/session-choice.constants.ts';
import type { ISessionChoiceStore } from './interfaces/session-choice-store.interface.ts';

/** `prefix` is the application's, before everything it keeps. */
export function createSessionChoiceStore(
    storage: Pick<Storage, 'getItem' | 'setItem'>,
    prefix: string,
): ISessionChoiceStore {
    const key = `${prefix}.${SESSION_CHOICE_KEY}`;
    return {
        // Any text may be in storage: it only counts when a session has it as its id.
        load: () => storage.getItem(key),
        save: (sessionId) => storage.setItem(key, sessionId),
    };
}
