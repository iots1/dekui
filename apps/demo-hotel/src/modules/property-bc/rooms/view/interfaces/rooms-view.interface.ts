import type { IFloorRow } from './floor-row.interface.ts';

export interface IRoomsView {
    el: HTMLElement;
    /** The room that has, or last had, the keyboard. */
    readonly current: string | null;
    focus: () => void;
    show: (floors: IFloorRow[]) => void;
}
