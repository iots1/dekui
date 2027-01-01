/**
 * A page may arrive after its window was closed, when its code was still on the way. Whichever
 * comes first, a page that was made is told once that it is gone.
 */
import type { IPage } from '../../core/interfaces/page.interface.ts';
import type { IPageSlot } from './interfaces/page-slot.interface.ts';

/** `name` is the route, for the error of asking too early. */
export function createPageSlot<Page extends Pick<IPage, 'onClose'>>(name: string): IPageSlot<Page> {
    let shown: Page | null = null;
    let isClosed = false;

    function tell(page: Page): void {
        try {
            page.onClose?.();
        } catch (error) {
            // The window is gone all the same, and the next one still has to get the keyboard.
            console.error(error);
        }
    }

    return {
        get page(): Page {
            if (shown === null) throw new Error(`"${name}" is still being created`);
            return shown;
        },
        show(page): boolean {
            if (isClosed) {
                tell(page);
                return false;
            }
            shown = page;
            return true;
        },
        close(): void {
            if (isClosed) return;
            isClosed = true;
            if (shown !== null) tell(shown);
        },
    };
}
