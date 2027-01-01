import type { IBinding } from './binding.interface.ts';

/** What a page hands the shell. */
export interface IPage {
    el: HTMLElement;
    keymap?: IBinding[];
    focusDefault?: () => void;
    /** The window got the keyboard; pages load their data here. */
    onActivate?: () => unknown;
    isDirty?: () => boolean;
    canClose?: () => boolean | Promise<boolean>;
    /**
     * The page is gone: its window was closed, or another page took its place. Stop here what
     * would go on without it, such as a timer. Not called when the browser leaves the application.
     */
    onClose?: () => void;
}
