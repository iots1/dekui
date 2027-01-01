import type { ApiClient } from '../../api/api-client.service.ts';
import type { IAppModule } from '../../core/interfaces/app-module.interface.ts';
import type { IUser } from '../../core/interfaces/user.interface.ts';

export interface IDesktopOptions {
    /** The element the desktop takes over. */
    root: HTMLElement;
    /** Prefix of everything kept in the browser's storage. */
    id: string;
    /** Shown in the menu bar. */
    name: string;
    user: IUser;
    modules: IAppModule[];
    /** Where the modules' data comes from: a server, or the mock. */
    api: ApiClient;
    /**
     * Where "Sign in again" leads once the session has ended, such as the page that signs in.
     * Without it the application is loaded again.
     */
    signIn?: () => void;
}
