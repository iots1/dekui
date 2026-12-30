/** A program in the dock. Without `command` it is shown as not in use yet. */
export interface ILauncherEntry {
    icon: string;
    mark: string;
    title: string;
    detail: string;
    color?: string;
    command?: string;
}
