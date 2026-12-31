export interface ICommand {
    id: string;
    title: string;
    detail?: string;
    keys?: string[];
    /** Left out for a user who lacks it. A command that opens a page names what the page names. */
    permission?: string;
    run: () => unknown;
}
