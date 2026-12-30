export interface IFormOptions {
    onChange?: (name: string) => void;
    /** The keyboard moved into that section. */
    onSection?: (id: string) => void;
    /** What Enter presses. */
    submitButton?: { click: () => void };
}
