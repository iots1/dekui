export interface ITimelineRow {
    id: string;
    title: string;
    detail?: string;
    /** Shown as closed, such as a room under repair. */
    isBlocked?: boolean;
}
