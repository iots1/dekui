import type { IScreenRect } from '../../domain/interfaces/screen-rect.interface.ts';
import type { IWindowState } from './window-state.interface.ts';
import type { IWindowTitle } from './window-title.interface.ts';

export interface IWindowView {
    el: HTMLElement;
    /** In the place of what the window held before. */
    mount: (pageEl: HTMLElement) => void;
    /** Takes the keyboard itself, when nothing in the page has it: a page still loading. */
    holdFocus: () => void;
    setTitle: (text: string, state: IWindowTitle) => void;
    place: (state: IWindowState) => void;
    /**
     * Into `slot` when leaving for the dock, out of it when coming back.
     * Resolves when the window has landed.
     */
    fly: (slot: IScreenRect | null, options: { isLeaving: boolean }) => Promise<void>;
}
