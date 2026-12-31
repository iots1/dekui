export interface IUserMenuItem {
    id: string;
    order: number;
    title: string;
    /** Left out for a user who lacks it. */
    permission?: string;
    run: () => unknown;
}
