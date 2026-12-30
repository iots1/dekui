import type { Direction } from '../types/direction.type.ts';

export interface IChange {
    direction: Direction;
    /** 'move' shifts the whole span; 'resize' only its end. */
    kind: 'move' | 'resize';
    /** How many days a left or right arrow is worth. */
    step: number;
}
