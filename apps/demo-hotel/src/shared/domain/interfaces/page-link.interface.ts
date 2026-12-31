import type { Params } from '@dekui/desktop-shell';

/** Where a page of another context is: what `workspace.open` takes. */
export interface IPageLink {
    route: string;
    params: Params;
}
