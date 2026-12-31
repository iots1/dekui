export interface IBinding {
    keys: string[];
    label: string;
    /** For a user who lacks it, the binding is not there and its keys do nothing. */
    permission?: string;
    /** What it returns is not used. */
    run: () => unknown;
    isEnabled?: () => boolean;
    /** Works, but is left out of the status bar. */
    isHidden?: boolean;
}
