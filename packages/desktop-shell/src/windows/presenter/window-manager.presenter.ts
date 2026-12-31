import type { IAppWindow } from '../../core/interfaces/app-window.interface.ts';
import type { IPage } from '../../core/interfaces/page.interface.ts';
import type { IRoute } from '../../core/interfaces/route.interface.ts';
import type { Params } from '../../core/types/params.type.ts';
import { t } from '../../i18n/shell.text.ts';
import { SPACE_COUNT } from '../domain/constants/spaces.constants.ts';
import { adjusted, cascade, clampBounds, halfOf, snapZone } from '../domain/geometry.model.ts';
import type { IWindowEntry } from '../domain/interfaces/window-entry.interface.ts';
import type { Adjustment } from '../domain/types/adjustment.type.ts';
import type { Bounds } from '../domain/types/bounds.type.ts';
import type { Side } from '../domain/types/side.type.ts';
import { createWindowView } from '../view/index.view.ts';
import { createLoadingView } from '../view/loading.view.ts';
import type { IAdjuster } from './interfaces/adjuster.interface.ts';
import type { IFocusOptions } from './interfaces/focus-options.interface.ts';
import type { IManagedWindow } from './interfaces/managed-window.interface.ts';
import type { IWindowManagerOptions } from './interfaces/window-manager-options.interface.ts';
import type { IWindowManager } from './interfaces/window-manager.interface.ts';

/**
 * Independent windows on several workspaces ("spaces").
 */
export function createWindowManager({
    screen,
    routes,
    canOpen,
    onRefused,
    makeContext,
    onChange,
    onDesktop,
    dockSlot,
}: IWindowManagerOptions): IWindowManager {
    const windows: IManagedWindow[] = []; // in opening order, which gives the Alt+number
    let active: IManagedWindow | null = null;
    let space = 0;
    let heading = 0; // where a slide in progress is going; `space` follows a frame later
    let depth = 0;
    let sequence = 0;
    let hidden: IManagedWindow[] = []; // what "show desktop" put away
    let flying = 0;

    function routeOf(name: string): IRoute {
        const route = routes.get(name);
        if (route === undefined) throw new Error(`No route is called "${name}"`);
        return route;
    }

    /** The route of that name, or null after saying that the user may not open it. */
    function openable(name: string): IRoute | null {
        const route = routeOf(name);
        if (canOpen(route)) return route;
        onRefused(route);
        return null;
    }

    const buildPath = (route: IRoute, params: Params): string =>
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

    const here = (): IManagedWindow[] => windows.filter((w) => w.space === space);
    const front = (): IManagedWindow | null =>
        here()
            .filter((w) => !w.isMinimized)
            .sort((a, b) => b.depth - a.depth)[0] ?? null;

    /** A page keeps its window after it has closed, so what it hands back is looked up. */
    const managed = (win: IAppWindow): IManagedWindow | undefined => windows.find((w) => w === win);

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
    function fly(win: IManagedWindow, { isLeaving }: { isLeaving: boolean }): void {
        if (win.space !== space) return;
        flying += 1;
        screen.setFlying(true);
        void win.view.fly(dockSlot(win.id), { isLeaving }).finally(() => {
            flying -= 1;
            screen.setFlying(flying > 0);
        });
    }

    /** The address says which window has the keyboard. */
    function showAddress(): void {
        const address = active === null ? location.pathname + location.search : `#/${active.path}`;
        history.replaceState(null, '', address);
    }

    function focusPage({ lastFocus, page, view }: IManagedWindow): void {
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

    function focus(win: IAppWindow, options?: IFocusOptions): void {
        const own = managed(win);
        if (own !== undefined) goTo(own.space, () => reveal(own, options));
    }

    function reveal(win: IManagedWindow, { isByPointer = false }: IFocusOptions = {}): void {
        const isNew = win !== active;
        const wasMinimized = win.isMinimized;
        win.isMinimized = false;
        if (isNew) {
            depth += 1;
            win.depth = depth;
            active = win;
            showAddress();
        }
        render();
        if (wasMinimized) fly(win, { isLeaving: false });
        if (!isNew) return;
        win.page.onActivate?.();
        if (!isByPointer) focusPage(win);
    }

    function focusDesktop({ isByPointer = false }: IFocusOptions = {}): void {
        if (active === null && isByPointer) return;
        active = null;
        showAddress();
        render();
        onDesktop({ isByPointer });
    }

    /** Hand the keyboard to the next window on this space, or to the desktop. */
    function settle(): void {
        const next = front();
        active = null;
        if (next === null) focusDesktop();
        else focus(next);
    }

    function build(route: IRoute, params: Params, path: string, bounds?: Bounds): IManagedWindow {
        sequence += 1;
        let beforeDrag: Pick<IManagedWindow, 'bounds' | 'isMaximized'> | null = null;
        let page: IPage | null = null;
        const view = createWindowView({
            focus: (isByPointer) => focus(win, { isByPointer }),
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
        const win: IManagedWindow = {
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
        const made = route.create(makeContext(win, params));
        if (made instanceof Promise) {
            const loading = createLoadingView();
            const waiting: IPage = {
                el: loading.el,
                // A page that never arrives brings no key of its own to close it with.
                keymap: [{ keys: ['Escape'], label: t('Close window'), run: () => close(win) }],
            };
            page = waiting;
            made.then(
                (loaded) => {
                    // Closed, or replaced by another page, while its code was on the way.
                    if (!windows.includes(win)) return;
                    page = loaded;
                    view.mount(loaded.el);
                    render();
                    if (active !== win) return;
                    loaded.onActivate?.();
                    // Until now the window itself held the keyboard.
                    win.lastFocus = null;
                    focusPage(win);
                },
                (error: unknown) => {
                    loading.fail();
                    // Still reaches the console, as it did when a page was made at once.
                    throw error;
                },
            );
        } else {
            page = made;
        }
        view.mount(page.el);
        return win;
    }

    function open(name: string, params: Params = {}): IAppWindow | null {
        const route = openable(name);
        if (route === null) return null;
        const path = buildPath(route, params);
        let win = windows.find((w) => w.path === path);
        if (win === undefined) {
            win = build(route, params, path);
            windows.push(win);
        }
        focus(win);
        return win;
    }

    function remove(win: IManagedWindow): void {
        windows.splice(windows.indexOf(win), 1);
        hidden = hidden.filter((w) => w !== win);
        win.view.el.remove();
        if (active === win) settle();
        else render();
    }

    async function close(win: IAppWindow | null = active): Promise<void> {
        if (win === null) return;
        if (win.page.isDirty?.() === true) focus(win); // show what is about to be discarded
        if (win.page.canClose !== undefined && !(await win.page.canClose())) return;
        const own = managed(win);
        if (own !== undefined) remove(own);
    }

    /** Swap a window's page in place, e.g. "new guest" becoming that guest's record. */
    function replace(target: IAppWindow, name: string, params: Params = {}): void {
        const win = managed(target);
        if (win === undefined) return; // closed while its page was saving
        const route = openable(name);
        if (route === null) return;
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

    function minimize(win: IManagedWindow | null = active): void {
        if (win === null) return;
        win.isMinimized = true;
        if (win === active) settle();
        else render();
        fly(win, { isLeaving: true });
    }

    function toggleMaximize(win: IManagedWindow | null = active): void {
        if (win === null) return;
        win.isMaximized = !win.isMaximized;
        render();
    }

    function snap(win: IManagedWindow, side: Side): void {
        win.isMaximized = false;
        win.bounds = halfOf(side, screen.clear());
        render();
    }

    function adjust(kind: Adjustment): IAdjuster | null {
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
    function moveToSpace(win: IManagedWindow | null, index: number): void {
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
            if (found === null || active?.path === path) return;
            // A refused path was typed into the address: take it back out.
            if (open(found.name, found.params) === null) showAddress();
        },
        refreshTitles: render,
        hasDirty: () => windows.some((w) => w.page.isDirty?.() === true),
        fit(): void {
            for (const win of windows) win.bounds = clampBounds(win.bounds, screen.size());
            render();
        },
        get list(): IWindowEntry[] {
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
        get active(): IManagedWindow | null {
            return active;
        },
        get space(): number {
            return space;
        },
    };
}
