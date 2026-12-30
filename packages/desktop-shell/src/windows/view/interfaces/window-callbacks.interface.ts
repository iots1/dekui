import type { IPoint } from '../../domain/interfaces/point.interface.ts';
import type { ISize } from '../../domain/interfaces/size.interface.ts';

export interface IWindowCallbacks {
    /** `isByPointer`: the click itself decides which control gets the caret. */
    focus: (isByPointer: boolean) => void;
    focusMoved: (element: HTMLElement) => void;
    clicked: () => void;
    close: () => void;
    minimize: () => void;
    maximize: () => void;
    /** -> where the window is when the drag begins. */
    dragStart: (pointer: IPoint) => IPoint;
    drag: (position: IPoint, pointer: IPoint) => void;
    drop: (pointer: IPoint) => void;
    resized: (size: ISize) => void;
}
