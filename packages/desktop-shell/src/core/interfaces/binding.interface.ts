export interface IBinding {
    keys: string[];
    label: string;
    /** What it returns is not used. */
    run: () => unknown;
    enabled?: () => boolean;
    /** Works, but is left out of the status bar. */
    hidden?: boolean;
}
