import type { Params } from '../types/params.type.ts';

/** A saved icon: it runs a command, or opens a route. */
export interface IShortcut {
    key: string;
    title: string;
    detail?: string;
    /** Missing in shortcuts saved before there were icons. */
    icon?: string;
    mark: string;
    color?: string;
    command?: string;
    route?: string;
    params?: Params;
}
