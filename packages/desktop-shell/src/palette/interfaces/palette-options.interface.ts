import type { ICommand } from '../../core/interfaces/command.interface.ts';
import type { ISearchResult } from '../../core/interfaces/search-result.interface.ts';

export interface IPaletteOptions {
    commands: ICommand[];
    search: (keyword: string) => Promise<ISearchResult[]>;
    /** Typed in already when it opens. */
    query?: string | undefined;
}
