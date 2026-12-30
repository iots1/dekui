import type { IPoint } from '../../domain/interfaces/point.interface.ts';

export const ADJUST_STEP_PX = 40;
export const ADJUST_FINE_STEP_PX = 8;
export const ADJUST_ARROWS: Readonly<Record<string, IPoint>> = {
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
};
