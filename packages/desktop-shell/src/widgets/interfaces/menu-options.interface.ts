import type { IMenuItem } from './menu-item.interface.ts';
import type { IPoint } from './point.interface.ts';

export interface IMenuOptions {
    title: string;
    /**
     * A promise when they have to be read first: the menu opens at once all the same, so that what
     * is typed meanwhile does not reach the page. Call `openMenu` before anything is awaited.
     */
    items: IMenuItem[] | Promise<IMenuItem[]>;
    at?: IPoint | undefined;
}
