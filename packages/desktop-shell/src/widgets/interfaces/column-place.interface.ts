export interface IColumnPlace<Item> {
    item: Item;
    /** Minutes after midnight, cut to the day. */
    top: number;
    bottom: number;
    column: number;
    columns: number;
}
