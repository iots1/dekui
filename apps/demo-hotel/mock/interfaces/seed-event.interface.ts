/** A row of data/events.json stands some days from today, with hours or whole days. */
export interface ISeedEvent {
    day_offset: number;
    /** A whole day or more, when there are no hours. */
    days?: number;
    start_time?: string;
    end_time?: string;
}
