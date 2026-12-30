import type { Bounds } from '../../domain/types/bounds.type.ts';

export interface IWindowState {
    /** Ignored while maximised. */
    bounds: Bounds;
    isMaximized: boolean;
    isHidden: boolean;
    isActive: boolean;
    depth: number;
}
