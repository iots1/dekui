import type { IShortcut } from './shortcut.interface.ts';

/** A record found by a search, or listed in a panel. */
export interface ISearchResult {
    title: string;
    detail?: string;
    /**
     * Left out for a user who lacks it. A record with a `shortcut` also follows the page or command
     * that the shortcut leads to.
     */
    permission?: string;
    shortcut?: IShortcut;
    run: () => unknown;
}
