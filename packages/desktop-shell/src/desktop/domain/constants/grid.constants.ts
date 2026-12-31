import type { Direction } from '../types/direction.type.ts';

export const ARROW_CELL_DIRECTIONS: Readonly<Record<string, Direction>> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
};

/** In pixels, for a page whose theme did not load: about what the default theme gives. */
export const FALLBACK_CELL = { width: 112, height: 124 } as const;
