import type { IApp } from './app.interface.ts';
import type { ICommand } from './command.interface.ts';
import type { IDashboard } from './dashboard.interface.ts';
import type { ILauncherEntry } from './launcher-entry.interface.ts';
import type { IRoute } from './route.interface.ts';
import type { ISearchResult } from './search-result.interface.ts';
import type { IServiceDeps } from './service-deps.interface.ts';
import type { IUserMenuItem } from './user-menu-item.interface.ts';

/** The default export of a *.module.ts file. */
export interface IAppModule {
    id: string;
    /** The module's part of `Services`, which its own declaration types. */
    services?: (deps: IServiceDeps) => object;
    /** Awaited before the first page. */
    init?: (app: IApp) => Promise<void>;
    routes?: IRoute[];
    commands?: (app: IApp) => ICommand[];
    launcher?: ILauncherEntry[];
    search?: (keyword: string, app: IApp) => Promise<ISearchResult[]>;
    dashboard?: (app: IApp) => Promise<IDashboard>;
    userMenu?: (app: IApp) => IUserMenuItem[];
}
