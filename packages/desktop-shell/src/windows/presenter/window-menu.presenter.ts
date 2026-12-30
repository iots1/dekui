import { t } from '../../i18n/shell.text.ts';
import { openMenu } from '../../widgets/menu.component.ts';
import { SPACE_COUNT } from '../domain/constants/spaces.constants.ts';
import type { IWindowManager } from './interfaces/window-manager.interface.ts';
import { adjustWindow } from './window-adjust.presenter.ts';

/** Everything the mouse can do to a window, for the keyboard. */
export function openWindowMenu(windows: IWindowManager): void {
    const win = windows.active;
    if (win === null) return;
    const spaces = Array.from({ length: SPACE_COUNT }, (_, i) => i).filter((i) => i !== win.space);
    void openMenu({
        title: t('Window: {title}', { title: win.title }),
        items: [
            { title: t('Maximise or restore'), run: (): void => windows.toggleMaximize() },
            { title: t('Snap to the left half'), run: (): void => windows.snap('left') },
            { title: t('Snap to the right half'), run: (): void => windows.snap('right') },
            { title: t('Move with the arrows'), run: (): void => adjustWindow(windows, 'move') },
            {
                title: t('Resize with the arrows'),
                run: (): void => adjustWindow(windows, 'resize'),
            },
            { title: t('Minimise to the Dock'), run: (): void => windows.minimize() },
            { title: t('Close the window'), run: (): Promise<void> => windows.close() },
            ...spaces.map((i) => ({
                title: t('Move to workspace {number}', { number: i + 1 }),
                run: (): void => windows.moveToSpace(i),
            })),
        ],
    });
}
