/** Where an event picked in the search stands. */
export interface ISearchPick {
    day: string;
    /** Undefined when the event no longer stands on that day. */
    entryId: string | undefined;
}
