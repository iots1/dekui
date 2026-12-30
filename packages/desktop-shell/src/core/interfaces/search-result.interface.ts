import type { IShortcut } from './shortcut.interface.ts';

/** A record found by a search, or listed in a panel. */
export interface ISearchResult {
    title: string;
    detail?: string;
    shortcut?: IShortcut;
    run: () => unknown;
}
