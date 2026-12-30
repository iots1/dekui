import type { IPageContext } from './page-context.interface.ts';
import type { IPage } from './page.interface.ts';

export interface IRoute {
    name: string;
    /** 'guests/:id' */
    path: string;
    title: string;
    create: (ctx: IPageContext) => IPage;
}
