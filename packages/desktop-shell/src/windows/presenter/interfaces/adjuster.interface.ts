import type { IPoint } from '../../domain/interfaces/point.interface.ts';

export interface IAdjuster {
    step: (by: IPoint) => void;
    undo: () => void;
}
