import type { IPoint } from '../../../widgets/interfaces/point.interface.ts';
import type { ISpot } from '../../domain/interfaces/spot.interface.ts';

export interface IWidgetsOptions {
    onHide: (id: string) => void;
    onMenu: (id: string, at: IPoint) => void;
    onPlace: (id: string, spot: ISpot) => void;
    onReturn: (id: string) => void;
    /** The desktop's rect. */
    bounds: () => DOMRect;
}
