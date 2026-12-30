import type { Frequency } from '../types/frequency.type.ts';

export interface IRule {
    freq: Frequency;
    interval: number;
    /** Weekly only: 0 is Sunday. Empty means the weekday it starts on. */
    byDay: number[];
    /** The last day it may fall on. */
    until: string | null;
    count: number | null;
}
