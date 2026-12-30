export interface ILanePlace<Item> {
    item: Item;
    /** Zero-based column of its first day shown. */
    column: number;
    length: number;
    lane: number;
    startsBefore: boolean;
    endsAfter: boolean;
}
