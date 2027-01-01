import type { IApp } from './app.interface.ts';
import type { ICommand } from './command.interface.ts';
import type { IDashboard } from './dashboard.interface.ts';
import type { ILauncherEntry } from './launcher-entry.interface.ts';
import type { IModuleDeps } from './module-deps.interface.ts';
import type { IRoute } from './route.interface.ts';
import type { ISearchResult } from './search-result.interface.ts';
import type { IUserMenuItem } from './user-menu-item.interface.ts';

/** The default export of a *.module.ts file. */
export interface IAppModule {
    id: string;
    /** The module's part of `Services`, which its own declaration types. */
    services?: (deps: IModuleDeps) => object;
    /**
     * Awaited before the first page: what the pages of the module cannot do without. When it fails,
     * the module stays closed and the others start. What the module can do without, it catches.
     */
    init?: (app: IApp) => Promise<void>;
    routes?: IRoute[];
    commands?: (app: IApp) => ICommand[];
    launcher?: ILauncherEntry[];
    /**
     * Asked at each letter that is typed. `signal` gives the search up, when another letter follows
     * or the box is gone: hand it to every request that the search makes.
     */
    search?: (keyword: string, app: IApp, signal: AbortSignal) => Promise<ISearchResult[]>;
    dashboard?: (app: IApp) => Promise<IDashboard>;
    userMenu?: (app: IApp) => IUserMenuItem[];
}
