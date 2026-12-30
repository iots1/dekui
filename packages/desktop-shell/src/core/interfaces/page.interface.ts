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
}
