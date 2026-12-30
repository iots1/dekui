export interface ICellSpot {
    day: string;
    /** Minutes after midnight, or null for the row of whole days. */
    minutes: number | null;
    id: string;
}
