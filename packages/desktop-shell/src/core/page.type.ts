/** What the shell and a page hand each other. */
import type { App } from './app.type.ts';

export interface Binding {
    keys: string[];
    label: string;
    /** What it returns is not used. */
    run: () => unknown;
    enabled?: () => boolean;
    /** Works, but is left out of the status bar. */
    hidden?: boolean;
}

export interface Page {
    el: HTMLElement;
    keymap?: Binding[];
    focusDefault?: () => void;
    /** The window got the keyboard; pages load their data here. */
    onActivate?: () => unknown;
    isDirty?: () => boolean;
    canClose?: () => boolean | Promise<boolean>;
}

export type Params = Record<string, string>;

export interface AppWindow {
    readonly id: string;
    title: string;
    readonly page: Page;
}

export interface Workspace {
    /** The window of that route, brought to the front or opened. */
    open(route: string, params?: Params): AppWindow;
    close(win?: AppWindow | null): Promise<void>;
    replace(win: AppWindow, route: string, params?: Params): void;
}

/** The application, as one page in its window sees it. */
export interface PageContext extends App {
    params: Params;
    win: AppWindow;
    isActive: () => boolean;
    setTitle: (title: string) => void;
    /** Call when dirty state or available shortcuts change. */
    refresh: () => void;
}
