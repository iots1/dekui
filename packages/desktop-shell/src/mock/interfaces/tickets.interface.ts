/** What the pretend object storage was told to expect: one upload for each signed URL. */
export interface ITickets {
    /** A signed URL was handed out for this object. */
    issue: (key: string) => void;
    /** Spends the URL of this object. False when none was signed, it was used, or it is old. */
    take: (key: string) => boolean;
    /** The bytes of this object have arrived. */
    keep: (key: string) => void;
    /** Gives an uploaded object to the record that names it. False for every record after it. */
    claim: (key: string) => boolean;
}
