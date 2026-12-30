/** What the desktop reads of a LauncherEntry. */
export interface IProgram {
    title: string;
    detail?: string;
    icon?: string;
    mark: string;
    color?: string;
    command?: string;
}
