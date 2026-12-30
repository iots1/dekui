export interface IWindowTitle {
    isDirty: boolean;
    /** Its place on this workspace, or null when it is on another one. */
    index: number | null;
}
