export interface IRecordList<Item> {
    el: HTMLUListElement;
    set: (items: Item[]) => void;
    focus: () => void;
    setDisabled: (isDisabled: boolean) => void;
}
