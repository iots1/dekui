import type { Direction } from '../types/direction.type.ts';

export const ARROW_CELL_DIRECTIONS: Readonly<Record<string, Direction>> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
};
