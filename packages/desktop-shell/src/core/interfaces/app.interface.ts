import type { ToastTone } from '../types/toast-tone.type.ts';
import type { IAppModule } from './app-module.interface.ts';
import type { ICommand } from './command.interface.ts';
import type { IDialogOptions } from './dialog-options.interface.ts';
import type { ISearchResult } from './search-result.interface.ts';
import type { Services } from './services.interface.ts';
import type { IShortcut } from './shortcut.interface.ts';
import type { IUser } from './user.interface.ts';
import type { IWorkspace } from './workspace.interface.ts';

export interface IApp {
    /** Prefix of everything the application keeps in the browser's storage. */
    id: string;
    services: Services;
    modules: IAppModule[];
    user: IUser;
    workspace: IWorkspace;
    desktop: { pin: (shortcut: IShortcut) => void };
    toast: (message: string, tone?: ToastTone) => void;
    dialog: <Value>(options: IDialogOptions<Value>) => Promise<Value | null>;
    /** Searches the records of every app. */
    search: (keyword: string) => Promise<ISearchResult[]>;
    commands: () => ICommand[];
}
