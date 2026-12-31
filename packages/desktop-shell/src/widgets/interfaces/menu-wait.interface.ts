import type { IMenuItem } from './menu-item.interface.ts';

/** An open menu that does not have its items yet. */
export interface IMenuWait {
    /** False once it was dismissed: what arrives then is dropped. */
    isOpen: () => boolean;
    /** The number typed while waiting, 1 for the first item; null when none was. */
    typedNumber: () => number | null;
    show: (items: IMenuItem[]) => void;
    choose: (item: IMenuItem) => void;
    close: () => void;
    fail: (error: unknown) => void;
}
