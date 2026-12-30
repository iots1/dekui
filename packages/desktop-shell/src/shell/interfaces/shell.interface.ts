import type { IBinding } from '../../core/interfaces/binding.interface.ts';
import type { IWindowScreen } from '../../windows/presenter/interfaces/window-screen.interface.ts';

export interface IShell {
    renderStatus: (bindings: IBinding[]) => void;
    screen: IWindowScreen;
    /** `counts[i]` = windows on workspace i. */
    renderSpaces: (current: number, counts: number[]) => void;
    mount: (desktopEl: HTMLElement, dockEl: HTMLElement) => void;
    /** Says something in place of the windows; an empty text takes it away. */
    showMessage: (text: string) => void;
}
