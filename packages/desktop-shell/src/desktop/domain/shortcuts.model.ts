import { guardOf, isText, undefinedOr } from '../../utils/guard.util.ts';
import { isRecord } from '../../utils/object.util.ts';
import type { Guard } from '../../utils/types/guard.type.ts';
import type { IDesktopShortcut } from './interfaces/desktop-shortcut.interface.ts';
import type { IGrid } from './interfaces/grid.interface.ts';
import type { IKeyed } from './interfaces/keyed.interface.ts';
import type { IProgram } from './interfaces/program.interface.ts';
import { addItem } from './layout.model.ts';
import type { DesktopItem } from './types/desktop-item.type.ts';

/** Programs that are not in use yet have no command, so nothing to point at. */
export const isInUse = <Entry extends IProgram>(
    entry: Entry,
): entry is Entry & { command: string } => entry.command !== undefined;

export function appShortcut(entry: IProgram & { command: string }): IDesktopShortcut {
    const { command, title, icon, mark, color } = entry;
    const shortcut: IDesktopShortcut = { key: `app:${command}`, command, title, mark };
    if (icon !== undefined) shortcut.icon = icon;
    if (color !== undefined) shortcut.color = color;
    return shortcut;
}

const isParams = (value: unknown): value is Record<string, string> =>
    isRecord(value) && Object.values(value).every(isText);

export const isShortcut: Guard<IDesktopShortcut> = guardOf<IDesktopShortcut>({
    key: isText,
    title: isText,
    detail: undefinedOr(isText),
    icon: undefinedOr(isText),
    mark: isText,
    color: undefinedOr(isText),
    command: undefinedOr(isText),
    route: undefinedOr(isText),
    params: undefinedOr(isParams),
});

/** The text of a drag, which any page can write; null when it is no shortcut. */
export function shortcutOf(text: string): IDesktopShortcut | null {
    try {
        const value: unknown = JSON.parse(text);
        return isShortcut(value) ? value : null;
    } catch {
        return null;
    }
}

/** Shortcuts saved before there were icons. Every record saved so far is a person. */
export const withIcons = <Item extends Pick<IDesktopShortcut, 'icon' | 'route' | 'command'>>(
    items: Item[],
    entries: Pick<IProgram, 'icon' | 'command'>[],
): (Item & { icon?: string })[] =>
    items.map((item) => {
        if (item.icon !== undefined) return item;
        const icon =
            item.route !== undefined
                ? 'user'
                : entries.find((entry) => entry.command === item.command)?.icon;
        return icon === undefined ? item : { ...item, icon };
    });

export const availableApps = (entries: IProgram[]): IDesktopShortcut[] =>
    entries.filter(isInUse).map(appShortcut);

export const defaultItems = (entries: IProgram[], grid: IGrid): DesktopItem[] =>
    availableApps(entries).reduce<DesktopItem[]>(
        (items, shortcut) => addItem(items, shortcut, grid),
        [],
    );

export const notOnDesktop = <Item extends IKeyed>(shortcuts: Item[], items: IKeyed[]): Item[] =>
    shortcuts.filter(
        (shortcut, i) =>
            !items.some((item) => item.key === shortcut.key) &&
            shortcuts.findIndex((other) => other.key === shortcut.key) === i,
    );
