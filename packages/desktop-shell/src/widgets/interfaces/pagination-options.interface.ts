export interface IPaginationOptions {
    onPage: (page: number) => void;
    onSize: () => void;
    onDone?: (() => void) | undefined;
}
