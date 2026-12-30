export interface IAttachmentListOptions<Item> {
    label: string;
    /** On the button that asks for a file. */
    button: string;
    /** The shortcut shown on the button; the page binds it to `pick()`. */
    keys?: string;
    onAdd: (file: File) => void;
    onOpen: (item: Item) => void;
    onRemove: (item: Item) => void;
}
