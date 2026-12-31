import type { IChange } from './change.interface.ts';
import type { ITimelineBar } from './timeline-bar.interface.ts';
import type { ITimelineRow } from './timeline-row.interface.ts';
import type { ITimelineSpan } from './timeline-span.interface.ts';

export interface ITimeline {
    el: HTMLElement;
    show: (rows: ITimelineRow[], bars: ITimelineBar[]) => void;
    /** The first day on screen. */
    readonly from: string;
    /** The day after the last one on screen. */
    readonly to: string;
    focus: () => void;
    /** The cursor's day, or the days selected with it. Null without rows. */
    readonly selection: ITimelineSpan | null;
    /** The bar under the cursor. */
    readonly bar: ITimelineBar | null;
    goTo: (day: string) => void;
    /** A week back or forward. */
    turn: (weeks: number) => void;
    /** Takes the arrows for the bar under the cursor; false when it may not change. */
    adjust: (kind: IChange['kind']) => boolean;
}
