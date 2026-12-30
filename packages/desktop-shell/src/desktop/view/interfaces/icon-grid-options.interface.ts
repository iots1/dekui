import type { IPoint } from '../../../widgets/interfaces/point.interface.ts';
import type { ICell } from '../../domain/interfaces/cell.interface.ts';
import type { DesktopItem } from '../../domain/types/desktop-item.type.ts';
import type { Direction } from '../../domain/types/direction.type.ts';

export interface IIconGridOptions {
    onOpen: (item: DesktopItem) => void;
    /** Shift+arrow: one cell that way. */
    onNudge: (key: string, direction: Direction) => void;
    onRemove: (key: string) => void;
    /** Dragged with the pointer to a cell that is free for it. */
    onDrop: (key: string, cell: ICell) => void;
    /** Where a dragged icon is thrown away. */
    bin: { isAt: (x: number, y: number) => boolean; mark: (isOver: boolean) => void };
    onMenu: (item: DesktopItem, at: IPoint) => void;
    onLeave: () => void;
    onResize: () => void;
    /** What lies over the grid, as it is on screen. */
    cover: () => DOMRect[];
}
