export interface IUserMenuItem {
    id: string;
    order: number;
    title: string;
    run: () => unknown;
}
