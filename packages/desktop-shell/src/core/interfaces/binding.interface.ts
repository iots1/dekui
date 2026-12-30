export interface IBinding {
    keys: string[];
    label: string;
    /** What it returns is not used. */
    run: () => unknown;
    isEnabled?: () => boolean;
    /** Works, but is left out of the status bar. */
    isHidden?: boolean;
}
