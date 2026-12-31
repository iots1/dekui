/**
 * Who is offered what. The server decides what a user may do and refuses the rest. The kit only
 * leaves out what would be refused, so that nobody is offered it: none of this is security.
 */
import type { IBinding } from '../core/interfaces/binding.interface.ts';
import type { ICommand } from '../core/interfaces/command.interface.ts';
import type { IDashboard } from '../core/interfaces/dashboard.interface.ts';
import type { ILauncherEntry } from '../core/interfaces/launcher-entry.interface.ts';
import type { IRoute } from '../core/interfaces/route.interface.ts';
import type { ISearchResult } from '../core/interfaces/search-result.interface.ts';
import type { IShortcut } from '../core/interfaces/shortcut.interface.ts';
import type { IUser } from '../core/interfaces/user.interface.ts';
import { pathOf } from './route.util.ts';
import type { ShortcutTarget } from './types/shortcut-target.type.ts';

/**
 * Whether to offer this user something that names `permission`. A user without a `permissions` list
 * has no access control, and what names no permission is offered to all. A permission held under a
 * condition counts too, since only the server can weigh the condition. A courtesy, not security:
 * the server refuses.
 */
export function isAllowed(user: IUser, permission?: string): boolean {
    if (user.permissions === undefined || permission === undefined) return true;
    return (
        user.permissions.includes(permission) ||
        user.conditional_permissions?.includes(permission) === true
    );
}

/** A page is closed until somebody says who may open it: under access control it has to name one. */
export const isRouteAllowed = (user: IUser, { permission }: Pick<IRoute, 'permission'>): boolean =>
    user.permissions === undefined || (permission !== undefined && isAllowed(user, permission));

export const offeredItems = <Item extends Pick<ICommand, 'permission'>>(
    user: IUser,
    items: Item[],
): Item[] => items.filter(({ permission }) => isAllowed(user, permission));

/** False for an id that no command has: that is not a matter of permission. */
export const isCommandRefused = (user: IUser, commands: ICommand[], id: string): boolean =>
    commands.some((command) => command.id === id && !isAllowed(user, command.permission));

/** A saved icon may outlive what it points to, or come from another page. A command goes first. */
export function shortcutTarget(
    user: IUser,
    { command, route, params }: Pick<IShortcut, 'command' | 'route' | 'params'>,
    routes: ReadonlyMap<string, IRoute>,
    commands: ICommand[],
): ShortcutTarget {
    if (command !== undefined) {
        if (isCommandRefused(user, commands, command)) return 'REFUSED';
        return commands.some(({ id }) => id === command) ? 'OPENABLE' : 'MISSING';
    }
    const page = route === undefined ? undefined : routes.get(route);
    if (page === undefined) return 'MISSING';
    if (!isRouteAllowed(user, page)) return 'REFUSED';
    return pathOf(page.path, params) === null ? 'MISSING' : 'OPENABLE';
}

/** A program follows the command it runs. */
export const offeredLauncher = (
    user: IUser,
    entries: ILauncherEntry[],
    commands: ICommand[],
): ILauncherEntry[] =>
    entries.filter(
        ({ command }) => command === undefined || !isCommandRefused(user, commands, command),
    );

/** A record follows the permission it names, and the page or command its shortcut leads to. */
export const offeredResults = (
    user: IUser,
    results: ISearchResult[],
    routes: ReadonlyMap<string, IRoute>,
    commands: ICommand[],
): ISearchResult[] =>
    offeredItems(user, results).filter(({ shortcut }) => {
        if (shortcut?.command !== undefined)
            return !isCommandRefused(user, commands, shortcut.command);
        const route = shortcut?.route === undefined ? undefined : routes.get(shortcut.route);
        return route === undefined || isRouteAllowed(user, route);
    });

export const offeredDashboards = (
    user: IUser,
    dashboards: IDashboard[],
    routes: ReadonlyMap<string, IRoute>,
    commands: ICommand[],
): IDashboard[] =>
    dashboards.map((dashboard) =>
        dashboard.lists === undefined
            ? dashboard
            : {
                  ...dashboard,
                  lists: dashboard.lists.map((list) => ({
                      ...list,
                      items: offeredResults(user, list.items, routes, commands),
                  })),
              },
    );

/**
 * The keys of a page, then those of the shell, without what the user may not do. A key that a page
 * names for something refused does nothing: the shell's own use of that key does not take over.
 */
export function offeredBindings(user: IUser, page: IBinding[], shell: IBinding[]): IBinding[] {
    const offered = offeredItems(user, page);
    const refused = new Set(
        page.filter((binding) => !offered.includes(binding)).flatMap(({ keys }) => keys),
    );
    return [
        ...offered,
        ...shell.flatMap((binding) => {
            const keys = binding.keys.filter((key) => !refused.has(key));
            return keys.length === 0 ? [] : [{ ...binding, keys }];
        }),
    ];
}
