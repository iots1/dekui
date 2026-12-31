/**
 * What the user keeps in the dock and which panels they have put away. Both are lists of keys,
 * so a program or panel added later behaves as new: unpinned, and shown.
 */
import { DOCK_DEFAULTS, DOCK_SIZES } from '../constants/dock.constants.ts';
import type { IDockSettings } from './interfaces/dock-settings.interface.ts';
import type { IProgram } from './interfaces/program.interface.ts';
import { appShortcut, availableApps, isInUse } from './shortcuts.model.ts';
import type { DockSize } from './types/dock-size.type.ts';

export const defaultDock = (entries: IProgram[]): string[] =>
    availableApps(entries).map((shortcut) => shortcut.key);

export const pin = (keys: string[], key: string): string[] =>
    keys.includes(key) ? keys : [...keys, key];

export const unpin = (keys: string[], key: string): string[] =>
    keys.filter((pinned) => pinned !== key);

/** The launcher entries in the dock, in pinned order; keys of programs that are gone drop out. */
export function pinnedEntries<Entry extends IProgram>(
    entries: Entry[],
    keys: string[],
): (Entry & { command: string })[] {
    const byKey = new Map(entries.filter(isInUse).map((entry) => [appShortcut(entry).key, entry]));
    return keys.flatMap((key) => byKey.get(key) ?? []);
}

export const toggle = (list: string[], id: string): string[] =>
    list.includes(id) ? list.filter((other) => other !== id) : [...list, id];

/** Typed text against what a program is called and what it is for. */
export function findEntries<Entry extends IProgram>(entries: Entry[], query: string): Entry[] {
    const wanted = query.trim().toLowerCase();
    return entries.filter((entry) =>
        [entry.title, entry.detail, entry.mark].join(' ').toLowerCase().includes(wanted),
    );
}

/** Whatever was saved, made safe to use: unknown or broken entries fall back to the default. */
export function dockSettings(saved: Record<string, unknown> = {}): IDockSettings {
    const size = (name: DockSize): number => {
        const value = saved[name];
        const { min, max } = DOCK_SIZES[name];
        return typeof value === 'number' && Number.isFinite(value)
            ? Math.min(max, Math.max(min, value))
            : DOCK_DEFAULTS[name];
    };
    return {
        is_auto_hidden: saved['is_auto_hidden'] === true,
        has_magnification: saved['has_magnification'] === true,
        icon_size: size('icon_size'),
        dock_size: size('dock_size'),
    };
}
