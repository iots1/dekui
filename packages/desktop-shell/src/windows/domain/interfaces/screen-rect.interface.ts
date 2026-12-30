import type { ISize } from './size.interface.ts';

/** The part of a DOMRect that a flight needs. */
export interface IScreenRect extends ISize {
    left: number;
    top: number;
}
