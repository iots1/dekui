export interface IPlacement {
    /** Zero-based column of the first day shown of it. */
    column: number;
    length: number;
    startsBefore: boolean;
    endsAfter: boolean;
}
