import { addItem, type Cell, type Grid, type Keyed } from './layout.model.ts';

/**
 * A shortcut is plain data so it can be saved: it runs a `command`, or opens a `route`.
 * The same shape as Shortcut in core/app.ts, which domain code may not import.
 */
export interface DesktopShortcut {
    key: string;
    title: string;
    detail?: string;
    /** Missing in shortcuts saved before there were icons. */
    icon?: string;
    mark: string;
    color?: string;
    command?: string;
    route?: string;
    params?: Record<string, string>;
}

/** A shortcut in its cell on the desktop. */
export type DesktopItem = DesktopShortcut & Cell;

/** What the desktop reads of a LauncherEntry. */
export interface Program {
    title: string;
    detail?: string;
    icon?: string;
    mark: string;
    color?: string;
    command?: string;
}

/** A program in the dock or the list of apps; `shortcut` is null when it is not in use yet. */
export interface ProgramTile<Link = DesktopShortcut | null> {
    entry: Program;
    shortcut: Link;
}

/** Programs that are not in use yet have no command, so nothing to point at. */
export const isInUse = <Entry extends Program>(
    entry: Entry,
): entry is Entry & { command: string } => entry.command !== undefined;

export function appShortcut(entry: Program & { command: string }): DesktopShortcut {
    const { command, title, icon, mark, color } = entry;
    const shortcut: DesktopShortcut = { key: `app:${command}`, command, title, mark };
    if (icon !== undefined) shortcut.icon = icon;
    if (color !== undefined) shortcut.color = color;
    return shortcut;
}

/** Shortcuts saved before there were icons. Every record saved so far is a person. */
export const withIcons = <Item extends Pick<DesktopShortcut, 'icon' | 'route' | 'command'>>(
    items: Item[],
    entries: Pick<Program, 'icon' | 'command'>[],
): (Item & { icon?: string })[] =>
    items.map((item) => {
        if (item.icon !== undefined) return item;
        const icon =
            item.route !== undefined
                ? 'user'
                : entries.find((e) => e.command === item.command)?.icon;
        return icon === undefined ? item : { ...item, icon };
    });

export const availableApps = (entries: Program[]): DesktopShortcut[] =>
    entries.filter(isInUse).map(appShortcut);

export const defaultItems = (entries: Program[], grid: Grid): DesktopItem[] =>
    availableApps(entries).reduce<DesktopItem[]>(
        (items, shortcut) => addItem(items, shortcut, grid),
        [],
    );

export const notOnDesktop = <Item extends Keyed>(shortcuts: Item[], items: Keyed[]): Item[] =>
    shortcuts.filter(
        (s, i) =>
            !items.some((item) => item.key === s.key) &&
            shortcuts.findIndex((other) => other.key === s.key) === i,
    );
