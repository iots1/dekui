import type { ArrowDirection } from '../types/arrow-direction.type.ts';

/** What an arrow key means on a grid of days. */
export const ARROW_DIRECTIONS: Readonly<Record<string, ArrowDirection>> = {
    ArrowLeft: 'left',
    ArrowRight: 'right',
    ArrowUp: 'up',
    ArrowDown: 'down',
};
