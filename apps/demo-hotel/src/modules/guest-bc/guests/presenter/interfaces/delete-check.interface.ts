import type { IPageContext } from '@dekui/desktop-shell';

/** What tells whether a guest may be deleted, and where the answer is said. */
export interface IDeleteCheck {
    /** -> undefined when there is no answer to act on: the user gave up, or a read is on its way. */
    hasStays: (guestId: string) => Promise<boolean | undefined>;
    toast: IPageContext['toast'];
}
