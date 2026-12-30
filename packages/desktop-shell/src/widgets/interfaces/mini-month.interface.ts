export interface IMiniMonth {
    el: HTMLElement;
    /** Marks `day` and turns to its month. */
    show: (day: string) => void;
}
