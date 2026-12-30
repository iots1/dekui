export interface IDialogAction<Value = unknown> {
    label: string;
    value: Value;
    /** A single letter, matched on the physical key. */
    key?: string;
    isPrimary?: boolean;
    /** Marks the action that saves, which is what turns it green. */
    isSave?: boolean;
    /** The dialog stays open while this returns false. */
    validate?: () => boolean;
}
