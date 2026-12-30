/** An open window, as the dock lists it. */
export interface IWindowEntry {
    id: string;
    title: string;
    space: number;
    /** Its number on the current workspace, -1 when it is on another one. */
    index: number;
    isActive: boolean;
    isMinimized: boolean;
    isDirty: boolean;
}
