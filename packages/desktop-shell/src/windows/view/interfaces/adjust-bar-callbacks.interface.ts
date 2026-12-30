import type { IPoint } from '../../domain/interfaces/point.interface.ts';

export interface IAdjustBarCallbacks {
    step: (by: IPoint, isShift: boolean) => void;
    /** Called once, when the keys are given back. */
    done: (isKept: boolean) => void;
}
