import type { ICell } from '../../domain/interfaces/cell.interface.ts';
import type { IGrid } from '../../domain/interfaces/grid.interface.ts';
import type { DesktopItem } from '../../domain/types/desktop-item.type.ts';

export interface IIconGrid {
    el: HTMLElement;
    size: () => IGrid;
    /** Without a key, the icon that had the keyboard last. */
    focus: (key?: string) => void;
    /** The cell under a pointer position. */
    cellAt: (x: number, y: number) => ICell;
    show: (items: DesktopItem[]) => void;
}
