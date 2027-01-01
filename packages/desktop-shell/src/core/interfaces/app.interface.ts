import type { ToastTone } from '../types/toast-tone.type.ts';
import type { ICommand } from './command.interface.ts';
import type { IDashboard } from './dashboard.interface.ts';
import type { IDialogOptions } from './dialog-options.interface.ts';
import type { ILauncherEntry } from './launcher-entry.interface.ts';
import type { ISearchResult } from './search-result.interface.ts';
import type { Services } from './services.interface.ts';
import type { IShortcut } from './shortcut.interface.ts';
import type { IUser } from './user.interface.ts';
import type { IWorkspace } from './workspace.interface.ts';

export interface IApp {
    /** Prefix of everything the application keeps in the browser's storage. */
    id: string;
    services: Services;
    /** The programs of every module; once the modules have started, those the user is offered. */
    launcher: ILauncherEntry[];
    user: IUser;
    /** Whether to offer the user what names this permission. A courtesy: the server refuses. */
    isAllowed: (permission?: string) => boolean;
    workspace: IWorkspace;
    desktop: { pin: (shortcut: IShortcut) => void };
    toast: (message: string, tone?: ToastTone) => void;
    dialog: <Value>(options: IDialogOptions<Value>) => Promise<Value | null>;
    /** Searches the records of every app. `signal` gives the search up: see `IAppModule.search`. */
    search: (keyword: string, signal?: AbortSignal) => Promise<ISearchResult[]>;
    commands: () => ICommand[];
    /** Today's numbers and lists, one for each module that has any and could give them. */
    dashboards: () => Promise<IDashboard[]>;
}
