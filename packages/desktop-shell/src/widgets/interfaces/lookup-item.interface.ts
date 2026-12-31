export interface ILookupItem {
    label: string;
    code?: string;
    /** What a pick-only field holds once this row is picked; without one, the label. */
    id?: string;
}
