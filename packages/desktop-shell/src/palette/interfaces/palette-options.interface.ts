import type { ICommand } from '../../core/interfaces/command.interface.ts';
import type { ISearchResult } from '../../core/interfaces/search-result.interface.ts';

export interface IPaletteOptions {
    commands: ICommand[];
    /** `signal` gives the search up, when another letter is typed or the palette closes. */
    search: (keyword: string, signal: AbortSignal) => Promise<ISearchResult[]>;
    /** Typed in already when it opens. */
    query?: string | undefined;
}
