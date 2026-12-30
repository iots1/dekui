/**
 * What the user keeps in the dock and which panels they have put away. Both are lists of keys,
 * so a program or panel added later behaves as new: unpinned, and shown.
 */
import { appShortcut, availableApps, isInUse, type Program } from './shortcuts.model.ts';

export const defaultDock = (entries: Program[]): string[] =>
    availableApps(entries).map((s) => s.key);

export const pin = (keys: string[], key: string): string[] =>
    keys.includes(key) ? keys : [...keys, key];

export const unpin = (keys: string[], key: string): string[] => keys.filter((k) => k !== key);

/** The launcher entries in the dock, in pinned order; keys of programs that are gone drop out. */
export function pinnedEntries<Entry extends Program>(
    entries: Entry[],
    keys: string[],
): (Entry & { command: string })[] {
    const byKey = new Map(entries.filter(isInUse).map((e) => [appShortcut(e).key, e]));
    return keys.flatMap((key) => byKey.get(key) ?? []);
}

export const toggle = (list: string[], id: string): string[] =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

/** Typed text against what a program is called and what it is for. */
export function findEntries<Entry extends Program>(entries: Entry[], query: string): Entry[] {
    const wanted = query.trim().toLowerCase();
    return entries.filter((e) =>
        [e.title, e.detail, e.mark].join(' ').toLowerCase().includes(wanted),
    );
}

/** How the dock looks and behaves. Sizes are in pixels at the browser's default text size. */
export interface DockSettings {
    is_auto_hidden: boolean;
    has_magnification: boolean;
    icon_size: number;
    dock_size: number;
}

export type DockSize = 'icon_size' | 'dock_size';

export const DOCK_DEFAULTS: Readonly<DockSettings> = {
    is_auto_hidden: false,
    has_magnification: false,
    icon_size: 44,
    dock_size: 8,
};

export const DOCK_SIZES: Record<DockSize, { min: number; max: number; step: number }> = {
    icon_size: { min: 32, max: 72, step: 4 },
    dock_size: { min: 2, max: 20, step: 2 },
};

/** Whatever was saved, made safe to use: unknown or broken entries fall back to the default. */
export function dockSettings(saved: Record<string, unknown> = {}): DockSettings {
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
