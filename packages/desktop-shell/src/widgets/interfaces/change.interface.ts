import type { ArrowDirection } from '../types/arrow-direction.type.ts';
import type { ChangeKind } from '../types/change-kind.type.ts';

export interface IChange {
    direction: ArrowDirection;
    /** 'move' shifts the whole span; 'resize' only its end. */
    kind: ChangeKind;
    /** How many days a left or right arrow is worth. */
    step: number;
}
