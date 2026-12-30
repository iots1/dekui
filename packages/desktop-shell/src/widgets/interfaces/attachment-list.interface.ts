export interface IAttachmentList<Item> {
    el: HTMLElement;
    set: (items: Item[]) => void;
    /** Ask for a file. Call it from a key press or a click, or the browser ignores it. */
    pick: () => void;
    focus: () => void;
    /** While a file is being sent. */
    setBusy: (isBusy: boolean) => void;
}
