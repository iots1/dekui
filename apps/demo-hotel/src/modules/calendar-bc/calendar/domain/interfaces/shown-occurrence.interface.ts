/** An occurrence as a page showed it, to tell whether it still stands so. */
export interface IShownOccurrence {
    /** When the series would have it, or null for an event that happens once. */
    original_starts_at: string | null;
    starts_at: string;
    ends_at: string;
    /** The rule of its series, or null for an event that happens once. */
    recurrence_rule: string | null;
}
