export interface IColumnPlace<Item> {
    item: Item;
    /** Minutes after midnight, cut to the day. */
    top: number;
    bottom: number;
    column: number;
    columns: number;
    /** How many columns it takes: up to the next one that is in its way. */
    span: number;
    /** Minutes from its top before another lies over it: its words stay within them. */
    clear: number;
}
