import type { IDockSettings } from '../domain/interfaces/dock-settings.interface.ts';
import type { DockSize } from '../domain/types/dock-size.type.ts';

export const DOCK_DEFAULTS: Readonly<IDockSettings> = {
    is_auto_hidden: false,
    has_magnification: false,
    icon_size: 44,
    dock_size: 8,
};

export const DOCK_SIZES: Readonly<Record<DockSize, { min: number; max: number; step: number }>> = {
    icon_size: { min: 32, max: 72, step: 4 },
    dock_size: { min: 2, max: 20, step: 2 },
};
