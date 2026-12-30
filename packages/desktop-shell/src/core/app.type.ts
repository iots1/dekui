/** What a module of an application offers the shell, and what the shell gives every module. */
import type { ApiClient } from '../api/api-client.service.ts';
import type { Page, PageContext, Params, Workspace } from './page.type.ts';

/**
 * The services of every app, in one object. Empty here: each module adds its own
 * (`declare module '@dekui/desktop-shell'`), so asking for a service that nobody provides does not compile.
 */
export interface Services {}

export interface User {
    id: string;
    fullname: string;
}

export type ToastTone = 'info' | 'success' | 'error';

export interface DialogAction<Value = unknown> {
    label: string;
    value: Value;
    /** A single letter, matched on the physical key. */
    key?: string;
    primary?: boolean;
    /** Marks the action that saves, which is what turns it green. */
    isSave?: boolean;
    /** The dialog stays open while this returns false. */
    validate?: () => boolean;
}

export interface DialogOptions<Value = unknown> {
    title: string;
    /** Text becomes a paragraph, so a page can confirm something without building DOM. */
    body?: string | Node;
    actions?: DialogAction<Value | null>[];
    className?: string;
    /** May refuse a dismissal, to protect typed input. */
    beforeDismiss?: () => boolean | Promise<boolean>;
}

/** A saved icon: it runs a command, or opens a route. */
export interface Shortcut {
    key: string;
    title: string;
    detail?: string;
    /** Missing in shortcuts saved before there were icons. */
    icon?: string;
    mark: string;
    color?: string;
    command?: string;
    route?: string;
    params?: Params;
}

/** A program in the dock. Without `command` it is shown as not in use yet. */
export interface LauncherEntry {
    icon: string;
    mark: string;
    title: string;
    detail: string;
    color?: string;
    command?: string;
}

export interface Command {
    id: string;
    title: string;
    detail?: string;
    keys?: string[];
    run: () => unknown;
}

export interface UserMenuItem {
    id: string;
    order: number;
    title: string;
    run: () => unknown;
}

/** A record found by a search, or listed in a panel. */
export interface SearchResult {
    title: string;
    detail?: string;
    shortcut?: Shortcut;
    run: () => unknown;
}

export interface Stat {
    label: string;
    value: number;
}

export interface DashboardList {
    id: string;
    title: string;
    /** Shown when there are no items. */
    empty: string;
    items: SearchResult[];
}

export interface Dashboard {
    stats?: Stat[];
    lists?: DashboardList[];
}

export interface Route {
    name: string;
    /** 'guests/:id' */
    path: string;
    title: string;
    create: (ctx: PageContext) => Page;
}

export interface App {
    /** Prefix of everything the application keeps in the browser's storage. */
    id: string;
    services: Services;
    modules: AppModule[];
    user: User;
    workspace: Workspace;
    desktop: { pin: (shortcut: Shortcut) => void };
    toast: (message: string, tone?: ToastTone) => void;
    dialog: <Value>(options: DialogOptions<Value>) => Promise<Value | null>;
    /** Searches the records of every app. */
    search: (keyword: string) => Promise<SearchResult[]>;
    commands: () => Command[];
}

/** What a module builds its services from. */
export interface ServiceDeps {
    /** The only way a module reads or writes data. */
    api: ApiClient;
}

/** The default export of a *.module.ts file. */
export interface AppModule {
    id: string;
    /** The module's part of `Services`, which its own declaration types. */
    services?: (deps: ServiceDeps) => object;
    /** Awaited before the first page. */
    init?: (app: App) => Promise<void>;
    routes?: Route[];
    commands?: (app: App) => Command[];
    launcher?: LauncherEntry[];
    search?: (keyword: string, app: App) => Promise<SearchResult[]>;
    dashboard?: (app: App) => Promise<Dashboard>;
    userMenu?: (app: App) => UserMenuItem[];
}
