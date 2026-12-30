export interface ICommand {
    id: string;
    title: string;
    detail?: string;
    keys?: string[];
    run: () => unknown;
}
