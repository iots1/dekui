import type { Route } from '../../core/app.type.ts';
import type { AppWindow, Page, PageContext, Params, Workspace } from '../../core/page.type.ts';
import {
    adjusted,
    cascade,
    clampBounds,
    halfOf,
    snapZone,
    SPACE_COUNT,
    type Adjustment,
    type Bounds,
    type Point,
    type ScreenRect,
    type Side,
    type Size,
    type WindowEntry,
} from '../domain/geometry.model.ts';
import { createWindowView, type WindowView } from '../view/index.view.ts';

export interface FocusOptions {
    /** The click itself decides which control gets the caret. */
    byPointer?: boolean;
}

/** Where windows live. */
export interface WindowScreen {
    el: HTMLElement;
    size: () => Size;
    /** The part the dock does not float over: where a new window opens. */
    clear: () => Size;
    /** The workspace button under a pointer position, or null. */
    spaceAt: (point: Point) => number | null;
    /** Changes workspace with the old one leaving as the new one arrives; `update` does it. */
    slide: (direction: 'forward' | 'back', update: () => void) => void;
    /** Lets a window be seen on its way to the dock, outside this area. */
    setFlying: (isFlying: boolean) => void;
    highlightSpace: (index: number | null) => void;
}

interface WindowManagerOptions {
    screen: WindowScreen;
    routes: Map<string, Route>;
    makeContext: (win: AppWindow, params: Params) => PageContext;
    onChange: () => void;
    /** The desktop got the keyboard. */
    onDesktop: (options: Required<FocusOptions>) => void;
    /** The screen rect of a window's entry in the dock, or null. */
    dockSlot: (id: string) => ScreenRect | null;
}

interface ManagedWindow extends AppWindow {
    readonly path: string;
    readonly view: WindowView;
    space: number;
    bounds: Bounds;
    isMaximized: boolean;
    isMinimized: boolean;
    depth: number;
    lastFocus: HTMLElement | null;
}

export interface Adjuster {
    step: (by: Point) => void;
    undo: () => void;
}

/** What the shell can do with windows, besides what a page can. */
export interface WindowManager extends Workspace {
    /** The window that has the keyboard, or null when the desktop does. */
    readonly active: (AppWindow & { readonly space: number }) | null;
    /** The current workspace. */
    readonly space: number;
    /** Every open window, in opening order. */
    readonly list: WindowEntry[];
    minimize: () => void;
    toggleMaximize: () => void;
    snap: (side: Side) => void;
    /**
     * Starts moving or resizing the active window in steps; null when the desktop is active.
     * `undo` puts it back where it was.
     */
    adjust: (kind: Adjustment) => Adjuster | null;
    /** Sends the active window there. */
    moveToSpace: (index: number) => void;
    switchSpace: (index: number) => void;
    focusDesktop: (options?: FocusOptions) => void;
    toggleDesktop: () => void;
    activateIndex: (index: number) => void;
    focusWindow: (id: string) => void;
    openPath: (path: string) => void;
    refreshTitles: () => void;
    hasDirty: () => boolean;
    /** Keep every window reachable after the browser window changes size. */
    fit: () => void;
}

/**
 * Independent windows on several workspaces ("spaces").
 */
export function createWindowManager({
    screen,
    routes,
    makeContext,
    onChange,
    onDesktop,
    dockSlot,
}: WindowManagerOptions): WindowManager {
    const windows: ManagedWindow[] = []; // in opening order, which gives the Alt+number
    let active: ManagedWindow | null = null;
    let space = 0;
    let heading = 0; // where a slide in progress is going; `space` follows a frame later
    let depth = 0;
    let sequence = 0;
    let hidden: ManagedWindow[] = []; // what "show desktop" put away
    let flying = 0;

    function routeOf(name: string): Route {
        const route = routes.get(name);
        if (route === undefined) throw new Error(`No route is called "${name}"`);
        return route;
    }

    const buildPath = (route: Route, params: Params): string =>
        route.path.replace(/:(\w+)/g, (_, key: string) => encodeURIComponent(String(params[key])));

    function match(path: string): { name: string; params: Params } | null {
        for (const route of routes.values()) {
            const keys: string[] = [];
            const pattern = route.path.replace(/:(\w+)/g, (_, key: string) => {
                keys.push(key);
                return '([^/]+)';
            });
            const found = new RegExp(`^${pattern}$`).exec(path);
            if (found !== null) {
                const params = keys.map((k, i): [string, string] => [
                    k,
                    decodeURIComponent(found[i + 1] ?? ''),
                ]);
                return { name: route.name, params: Object.fromEntries(params) };
            }
        }
        return null;
    }

    const here = (): ManagedWindow[] => windows.filter((w) => w.space === space);
    const front = (): ManagedWindow | null =>
        here()
            .filter((w) => !w.isMinimized)
            .sort((a, b) => b.depth - a.depth)[0] ?? null;

    /** A page keeps its window after it has closed, so what it hands back is looked up. */
    const managed = (win: AppWindow): ManagedWindow | undefined => windows.find((w) => w === win);

    function render(): void {
        const onSpace = here();
        for (const win of windows) {
            const index = onSpace.indexOf(win);
            win.view.setTitle(win.title, {
                isDirty: win.page.isDirty?.() === true,
                index: index < 0 ? null : index,
            });
            win.view.place({
                bounds: win.bounds,
                isMaximized: win.isMaximized,
                isHidden: win.space !== space || win.isMinimized,
                isActive: win === active,
                depth: win.depth,
            });
        }
        onChange();
    }

    /** Play the trip to or from the dock; call after render(), when the dock is up to date. */
    function fly(win: ManagedWindow, { isLeaving }: { isLeaving: boolean }): void {
        if (win.space !== space) return;
        flying += 1;
        screen.setFlying(true);
        void win.view.fly(dockSlot(win.id), { isLeaving }).finally(() => {
            flying -= 1;
            screen.setFlying(flying > 0);
        });
    }

    function focusPage({ lastFocus, page, view }: ManagedWindow): void {
        const isThere = lastFocus?.isConnected === true && lastFocus.closest('[hidden]') === null;
        if (isThere) lastFocus.focus();
        else page.focusDefault?.();
        // Otherwise the keys would still go to the window it came from.
        view.holdFocus();
    }

    function goTo(index: number, then: () => void): void {
        if (index === heading) {
            then();
            return;
        }
        const direction = index > heading ? 'forward' : 'back';
        heading = index;
        screen.slide(direction, () => {
            space = index;
            then();
        });
    }

    function focus(win: AppWindow, options?: FocusOptions): void {
        const own = managed(win);
        if (own !== undefined) goTo(own.space, () => reveal(own, options));
    }

    function reveal(win: ManagedWindow, { byPointer = false }: FocusOptions = {}): void {
        const isNew = win !== active;
        const wasMinimized = win.isMinimized;
        win.isMinimized = false;
        if (isNew) {
            depth += 1;
            win.depth = depth;
            active = win;
            history.replaceState(null, '', `#/${win.path}`);
        }
        render();
        if (wasMinimized) fly(win, { isLeaving: false });
        if (!isNew) return;
        win.page.onActivate?.();
        if (!byPointer) focusPage(win);
    }

    function focusDesktop({ byPointer = false }: FocusOptions = {}): void {
        if (active === null && byPointer) return;
        active = null;
        history.replaceState(null, '', location.pathname + location.search);
        render();
        onDesktop({ byPointer });
    }

    /** Hand the keyboard to the next window on this space, or to the desktop. */
    function settle(): void {
        const next = front();
        active = null;
        if (next === null) focusDesktop();
        else focus(next);
    }

    function build(route: Route, params: Params, path: string, bounds?: Bounds): ManagedWindow {
        sequence += 1;
        let beforeDrag: Pick<ManagedWindow, 'bounds' | 'isMaximized'> | null = null;
        let page: Page | null = null;
        const view = createWindowView({
            focus: (byPointer) => focus(win, { byPointer }),
            focusMoved(element) {
                win.lastFocus = element;
            },
            clicked() {
                if (active === win && document.activeElement === document.body) focusPage(win);
            },
            close: () => void close(win),
            minimize: () => minimize(win),
            maximize: () => toggleMaximize(win),
            dragStart(pointer) {
                beforeDrag = { bounds: win.bounds, isMaximized: win.isMaximized };
                // A maximised window comes loose with its title bar under the pointer.
                if (win.isMaximized) {
                    const box = screen.el.getBoundingClientRect();
                    const x = pointer.x - box.left - win.bounds.width / 2;
                    win.bounds = clampBounds({ ...win.bounds, x, y: 0 }, screen.size());
                    toggleMaximize(win);
                }
                return win.bounds;
            },
            drag(position, pointer) {
                win.bounds = clampBounds({ ...win.bounds, ...position }, screen.size());
                screen.highlightSpace(screen.spaceAt(pointer));
                render();
            },
            drop(pointer) {
                screen.highlightSpace(null);
                const target = screen.spaceAt(pointer);
                if (target !== null) {
                    // It travels as it was, not parked against the menu bar where it was let go.
                    if (beforeDrag !== null) {
                        win.bounds = beforeDrag.bounds;
                        win.isMaximized = beforeDrag.isMaximized;
                    }
                    moveToSpace(win, target);
                    render();
                    return;
                }
                const box = screen.el.getBoundingClientRect();
                const zone = snapZone(
                    { x: pointer.x - box.left, y: pointer.y - box.top },
                    screen.size(),
                );
                if (zone === 'max') toggleMaximize(win);
                else if (zone !== null) snap(win, zone);
            },
            resized(size) {
                if (!win.isMaximized) win.bounds = { ...win.bounds, ...size };
            },
        });
        const win: ManagedWindow = {
            id: `window-${sequence}`,
            path,
            title: route.title,
            view,
            space,
            bounds: bounds ?? cascade(here().length, screen.clear()),
            isMaximized: false,
            isMinimized: false,
            depth: 0,
            lastFocus: null,
            get page() {
                if (page === null) throw new Error(`"${route.name}" is still being created`);
                return page;
            },
        };
        screen.el.append(view.el);
        page = route.create(makeContext(win, params));
        view.mount(page.el);
        return win;
    }

    function open(name: string, params: Params = {}): AppWindow {
        const route = routeOf(name);
        const path = buildPath(route, params);
        let win = windows.find((w) => w.path === path);
        if (win === undefined) {
            win = build(route, params, path);
            windows.push(win);
        }
        focus(win);
        return win;
    }

    function remove(win: ManagedWindow): void {
        windows.splice(windows.indexOf(win), 1);
        hidden = hidden.filter((w) => w !== win);
        win.view.el.remove();
        if (active === win) settle();
        else render();
    }

    async function close(win: AppWindow | null = active): Promise<void> {
        if (win === null) return;
        if (win.page.isDirty?.() === true) focus(win); // show what is about to be discarded
        if (win.page.canClose !== undefined && !(await win.page.canClose())) return;
        const own = managed(win);
        if (own !== undefined) remove(own);
    }

    /** Swap a window's page in place, e.g. "new guest" becoming that guest's record. */
    function replace(target: AppWindow, name: string, params: Params = {}): void {
        const win = managed(target);
        if (win === undefined) return; // closed while its page was saving
        const route = routeOf(name);
        const path = buildPath(route, params);
        if (windows.some((w) => w.path === path)) {
            remove(win);
            open(name, params);
            return;
        }
        const next = build(route, params, path, win.bounds);
        next.space = win.space;
        next.depth = win.depth;
        next.isMaximized = win.isMaximized;
        next.isMinimized = win.isMinimized;
        windows.splice(windows.indexOf(win), 1, next);
        win.view.el.remove();
        if (active === win) {
            active = null;
            focus(next);
        } else render();
    }

    function minimize(win: ManagedWindow | null = active): void {
        if (win === null) return;
        win.isMinimized = true;
        if (win === active) settle();
        else render();
        fly(win, { isLeaving: true });
    }

    function toggleMaximize(win: ManagedWindow | null = active): void {
        if (win === null) return;
        win.isMaximized = !win.isMaximized;
        render();
    }

    function snap(win: ManagedWindow, side: Side): void {
        win.isMaximized = false;
        win.bounds = halfOf(side, screen.clear());
        render();
    }

    function adjust(kind: Adjustment): Adjuster | null {
        const win = active;
        if (win === null) return null;
        const before = { bounds: win.bounds, isMaximized: win.isMaximized };
        // A maximised window comes loose at the size of the screen.
        if (win.isMaximized) win.bounds = { x: 0, y: 0, ...screen.size() };
        win.isMaximized = false;
        render();
        return {
            step(by): void {
                win.bounds = adjusted(win.bounds, kind, by, screen.size());
                render();
            },
            undo(): void {
                win.bounds = before.bounds;
                win.isMaximized = before.isMaximized;
                render();
            },
        };
    }

    function switchSpace(index: number): void {
        if (index === heading || index < 0 || index >= SPACE_COUNT) return;
        goTo(index, settle);
    }

    /** The window leaves; the user stays on the space they are on. */
    function moveToSpace(win: ManagedWindow | null, index: number): void {
        if (win === null || index === win.space) return;
        win.space = index;
        depth += 1;
        win.depth = depth;
        if (win === active) settle();
        else render();
    }

    /** Put every window on this space away, or bring them back. */
    function toggleDesktop(): void {
        const shown = here().filter((w) => !w.isMinimized);
        if (shown.length > 0) {
            hidden = shown.sort((a, b) => a.depth - b.depth);
            for (const win of shown) win.isMinimized = true;
            focusDesktop();
            for (const win of shown) fly(win, { isLeaving: true });
            return;
        }
        const back = hidden.filter((w) => w.space === space);
        for (const win of back) win.isMinimized = false;
        const last = back.at(-1);
        if (last !== undefined) focus(last);
        for (const win of back) fly(win, { isLeaving: false });
    }

    return {
        open,
        close,
        replace,
        minimize: () => minimize(),
        toggleMaximize: () => toggleMaximize(),
        snap(side): void {
            if (active !== null) snap(active, side);
        },
        adjust,
        moveToSpace: (index) => moveToSpace(active, index),
        switchSpace,
        focusDesktop,
        toggleDesktop,
        activateIndex(index): void {
            const win = here()[index];
            if (win !== undefined) focus(win);
        },
        focusWindow(id): void {
            const win = windows.find((w) => w.id === id);
            if (win !== undefined) focus(win);
        },
        openPath(path): void {
            const found = match(path);
            if (found !== null && active?.path !== path) open(found.name, found.params);
        },
        refreshTitles: render,
        hasDirty: () => windows.some((w) => w.page.isDirty?.() === true),
        fit(): void {
            for (const win of windows) win.bounds = clampBounds(win.bounds, screen.size());
            render();
        },
        get list(): WindowEntry[] {
            const onSpace = here();
            return windows.map((w) => ({
                id: w.id,
                title: w.title,
                space: w.space,
                index: onSpace.indexOf(w),
                isActive: w === active,
                isMinimized: w.isMinimized,
                isDirty: w.page.isDirty?.() === true,
            }));
        },
        get active(): ManagedWindow | null {
            return active;
        },
        get space(): number {
            return space;
        },
    };
}
