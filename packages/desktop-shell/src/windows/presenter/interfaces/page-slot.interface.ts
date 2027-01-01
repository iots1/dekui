import type { IPage } from '../../../core/interfaces/page.interface.ts';

/** The page of one window, and the word to it that the window is gone. */
export interface IPageSlot<Page extends Pick<IPage, 'onClose'>> {
    /** The page shown. Asking before there is one is an error. */
    readonly page: Page;
    /**
     * Puts a page in the place of the one shown, which is not told: it is the page that said
     * "loading". False when the window has gone meanwhile: that page is told at once, and not shown.
     */
    show: (page: Page) => boolean;
    /** The window is gone. Tells the page shown, the first time only. */
    close: () => void;
}
