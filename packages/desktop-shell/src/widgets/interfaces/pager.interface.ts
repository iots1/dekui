import type { IPageInfo } from '../../utils/interfaces/page-info.interface.ts';

export interface IPager {
    el: HTMLElement;
    set: (incoming: Partial<IPageInfo>) => void;
    turn: (delta: number) => void;
    readonly pageSize: number;
}
