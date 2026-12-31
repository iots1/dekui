import type { ITimelineBar } from './timeline-bar.interface.ts';
import type { ITimelineSpan } from './timeline-span.interface.ts';

export interface ITimelineOptions {
    label: string;
    /** How many days are on screen. */
    days?: number;
    /** A length in the words of the application, such as nights for rooms. */
    lengthOf?: (days: number) => string;
    /** Enter or a double click: the days picked, and the bar under the cursor. */
    onOpen: (span: ITimelineSpan, bar: ITimelineBar | null) => void;
    /** A bar was moved or lengthened. Refuse by showing the old rows again. */
    onChange?: (bar: ITimelineBar, next: ITimelineSpan) => void;
    /** Other days are on screen: by a key, a drag or a call. Not said of the first drawing. */
    onRange?: () => void;
}
