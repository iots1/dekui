import type { IMenuItem } from './menu-item.interface.ts';
import type { IPoint } from './point.interface.ts';

export interface IMenuOptions {
    title: string;
    items: IMenuItem[];
    at?: IPoint | undefined;
}
