import type { IPageContext } from './page-context.interface.ts';
import type { IPage } from './page.interface.ts';

export interface IRoute {
    name: string;
    /** 'guests/:id' */
    path: string;
    title: string;
    /**
     * Makes the page. With a promise the window opens at once and shows that it is loading, so a
     * manifest can `import()` the page when it is first opened, and not when the application starts.
     */
    create: (ctx: IPageContext) => IPage | Promise<IPage>;
}
