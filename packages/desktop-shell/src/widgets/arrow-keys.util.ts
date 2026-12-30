import type { Direction } from './types/direction.type.ts';

/** What an arrow key means on a grid of days. */
export const ARROWS: Record<string, Direction> = {
    ArrowLeft: 'left',
    ArrowRight: 'right',
    ArrowUp: 'up',
    ArrowDown: 'down',
};
