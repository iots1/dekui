export interface ITimelineSpan {
    rowId: string;
    from: string;
    /** The first day that is not part of it. */
    to: string;
}
