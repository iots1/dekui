import type { IPage } from './page.interface.ts';

export interface IAppWindow {
    readonly id: string;
    title: string;
    readonly page: IPage;
}
