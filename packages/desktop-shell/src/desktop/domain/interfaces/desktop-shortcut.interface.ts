/**
 * A shortcut is plain data so it can be saved: it runs a `command`, or opens a `route`.
 * The same shape as IShortcut in core/interfaces/, which domain code may not import.
 */
export interface IDesktopShortcut {
    key: string;
    title: string;
    detail?: string;
    /** Missing in shortcuts saved before there were icons. */
    icon?: string;
    mark: string;
    color?: string;
    command?: string;
    route?: string;
    params?: Record<string, string>;
}
