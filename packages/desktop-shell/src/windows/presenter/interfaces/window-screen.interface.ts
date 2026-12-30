import type { IPoint } from '../../domain/interfaces/point.interface.ts';
import type { ISize } from '../../domain/interfaces/size.interface.ts';

/** Where windows live. */
export interface IWindowScreen {
    el: HTMLElement;
    size: () => ISize;
    /** The part the dock does not float over: where a new window opens. */
    clear: () => ISize;
    /** The workspace button under a pointer position, or null. */
    spaceAt: (point: IPoint) => number | null;
    /** Changes workspace with the old one leaving as the new one arrives; `update` does it. */
    slide: (direction: 'forward' | 'back', update: () => void) => void;
    /** Lets a window be seen on its way to the dock, outside this area. */
    setFlying: (isFlying: boolean) => void;
    highlightSpace: (index: number | null) => void;
}
