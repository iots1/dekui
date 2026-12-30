/** One room on the plan, ready to be drawn. */
export interface IRoomTile {
    id: string;
    number: string;
    type: string;
    /** Names the style, and `label` is what is read. */
    state: string;
    label: string;
    guest: string;
}
