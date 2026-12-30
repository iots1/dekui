/** Moving and resizing with the keyboard, for what the mouse does by dragging. */
import { t } from '../../i18n/shell.text.ts';
import type { Adjustment } from '../domain/types/adjustment.type.ts';
import { openAdjustBar } from '../view/adjust-bar.view.ts';
import type { IWindowManager } from './interfaces/window-manager.interface.ts';

export function adjustWindow(windows: IWindowManager, kind: Adjustment): void {
    const adjuster = windows.adjust(kind);
    if (adjuster === null) return;
    openAdjustBar(kind === 'move' ? t('Move the window') : t('Resize the window'), {
        step: adjuster.step,
        done(isKept): void {
            if (!isKept) adjuster.undo();
        },
    });
}
