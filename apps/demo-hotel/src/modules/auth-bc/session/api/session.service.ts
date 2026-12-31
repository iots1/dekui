/** /sessions */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

import type { ISession } from '../domain/interfaces/session.interface.ts';
import { isSession } from '../domain/session.model.ts';
import { SESSIONS_PATH } from './constants/sessions-path.constants.ts';

export class SessionService {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    /**
     * The sessions of the demo users. A real server answers only the one that is signed in; the
     * demo has no sign-in, so its mock holds one for each role to choose from.
     */
    findAll(): Promise<ISession[]> {
        return this.#api.findAll(SESSIONS_PATH, isSession);
    }
}
