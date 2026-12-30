import type { IApp } from '../../core/interfaces/app.interface.ts';
import type { IDashboard } from '../../core/interfaces/dashboard.interface.ts';
import { localized } from '../../i18n/i18n.util.ts';
import { t } from '../../i18n/shell.text.ts';
import { messageOf } from '../../utils/error.util.ts';
import { joinFacts } from '../../utils/text.util.ts';
import type { IMenuItem } from '../../widgets/interfaces/menu-item.interface.ts';
import type { IPoint } from '../../widgets/interfaces/point.interface.ts';
import { openMenu } from '../../widgets/menu.component.ts';
import type { IWindowManager } from '../../windows/presenter/interfaces/window-manager.interface.ts';
import { createDesktopStore } from '../api/desktop.store.ts';
import type { IWallpaperPreset } from '../api/interfaces/wallpaper-preset.interface.ts';
import { loadWallpapers, readImage } from '../api/wallpaper.service.ts';
import {
    defaultDock,
    dockSettings,
    pin as pinKey,
    pinnedEntries,
    toggle,
    unpin,
} from '../domain/dock.model.ts';
import type { ICell } from '../domain/interfaces/cell.interface.ts';
import type { IDesktopShortcut } from '../domain/interfaces/desktop-shortcut.interface.ts';
import type { IDockSettings } from '../domain/interfaces/dock-settings.interface.ts';
import type { IProgramTile } from '../domain/interfaces/program-tile.interface.ts';
import type { IWallpaper } from '../domain/interfaces/wallpaper.interface.ts';
import {
    addItem,
    fitToGrid,
    moveItem,
    nudgeItem,
    removeItem,
    tidy,
} from '../domain/layout.model.ts';
import { dockPanel, placePanel } from '../domain/panels.model.ts';
import {
    appShortcut,
    availableApps,
    defaultItems,
    isInUse,
    notOnDesktop,
    withIcons,
} from '../domain/shortcuts.model.ts';
import type { DesktopItem } from '../domain/types/desktop-item.type.ts';
import type { Spots } from '../domain/types/spots.type.ts';
import { openAppsDialog } from '../view/components/apps-dialog.component.ts';
import { openDockSettings } from '../view/components/dock-settings.component.ts';
import { createDesktopView } from '../view/index.view.ts';
import type { PanelData } from '../view/types/panel-data.type.ts';
import type { IDesktop } from './interfaces/desktop.interface.ts';

/**
 * The first screen and the user's own workspace: shortcuts, dock and side panels they arrange,
 * their wallpaper, today's numbers. Work opens in windows on top of it.
 */
export function createDesktop(app: IApp, workspace: IWindowManager): IDesktop {
    const store = createDesktopStore(window.localStorage, `${app.id}.desktop.${app.user.id}`);
    const entries = app.modules.flatMap((m) => m.launcher ?? []);
    const saved = store.load();
    const savedItems = saved?.items ?? null;
    let items: DesktopItem[] | null = savedItems === null ? null : withIcons(savedItems, entries);
    let wallpaper: IWallpaper | null = saved?.wallpaper ?? null;
    let dock = saved?.dock ?? defaultDock(entries);
    let hiddenPanels = saved?.hiddenPanels ?? [];
    let style = saved?.dock_style ?? dockSettings();
    let spots: Spots = saved?.panel_spots ?? {};
    let panels: PanelData[] = [];
    const apps: IProgramTile[] = entries.map((entry) => ({
        entry,
        shortcut: isInUse(entry) ? appShortcut(entry) : null,
    }));
    let presets: IWallpaperPreset[] = [];
    let records: IDesktopShortcut[] = [];
    let ticket = 0;

    const view = createDesktopView({
        more: () => openApps(),
        dockMenu: (shortcut, at) => appMenu(shortcut, at),
        unpin: (key) => setDock(unpin(dock, key)),
        dockSettings: () => editDock(),
        dockBackground: (at) => dockMenu(at),
        hidePanel: (id) => hidePanel(id),
        placePanel: (id, point) => setSpots(placePanel(spots, id, point)),
        returnPanel: (id) => setSpots(dockPanel(spots, id)),
        panelMenu: (id, at) => panelMenu(id, at),
        open: (shortcut) => open(shortcut),
        nudge: (key, direction) => {
            change(nudgeItem(placed(), key, direction, view.gridSize()));
            view.focusIcon(key);
        },
        move: (key, cell) => move(key, cell),
        add: (shortcut, cell) => add(shortcut, cell),
        remove: (key) => remove(key),
        iconMenu: (item, at) => iconMenu(item, at),
        menu: (at) => desktopMenu(at),
        image: (file) => void useImage(file),
        resize: () => showIcons(),
        search: () => void search(),
        window: (id) => workspace.focusWindow(id),
    });

    /** What is on screen now. Saved positions change only when the user changes something. */
    const placed = (): DesktopItem[] => {
        const grid = view.gridSize();
        return fitToGrid(items ?? defaultItems(entries, grid), grid);
    };
    const showIcons = (): void => view.showIcons(placed());

    function save(): boolean {
        try {
            store.save({
                items,
                wallpaper,
                dock,
                hiddenPanels,
                dock_style: style,
                panel_spots: spots,
            });
            return true;
        } catch {
            app.toast(t('Could not save the desktop: browser storage is full'), 'error');
            return false;
        }
    }

    function change(next: DesktopItem[]): void {
        items = next;
        save();
        showIcons();
    }

    const move = (key: string, cell: ICell): void =>
        change(moveItem(placed(), key, cell, view.gridSize()));
    const add = (shortcut: IDesktopShortcut, cell: ICell | null): void =>
        change(addItem(placed(), shortcut, view.gridSize(), cell));

    function remove(key: string): void {
        const item = placed().find((i) => i.key === key);
        if (item === undefined) return;
        change(removeItem(placed(), key));
        app.toast(t('Removed "{title}". Press Alt+A to add it back', { title: item.title }));
        view.focusIcon();
    }

    const isPinned = (key: string): boolean => dock.includes(key);
    const showDock = (): void =>
        view.showApps(
            pinnedEntries(entries, dock).map((entry) => ({
                entry,
                shortcut: appShortcut(entry),
            })),
        );

    function setDock(next: string[]): void {
        dock = next;
        save();
        showDock();
    }

    function setStyle(next: IDockSettings): void {
        style = next;
        view.applyDock(style);
        save();
        // The room left for windows changes with the dock.
        workspace.fit();
    }

    const editDock = (): void => void openDockSettings({ settings: style, onChange: setStyle });

    function dockMenu(at: IPoint): void {
        const { is_auto_hidden, has_magnification } = style;
        void openMenu({
            title: 'Dock',
            at,
            items: [
                {
                    title: is_auto_hidden
                        ? t('Keep the Dock visible')
                        : t('Hide the Dock automatically'),
                    run: (): void => setStyle({ ...style, is_auto_hidden: !is_auto_hidden }),
                },
                {
                    title: has_magnification
                        ? t('Turn magnification off')
                        : t('Magnify icons on hover'),
                    run: (): void => setStyle({ ...style, has_magnification: !has_magnification }),
                },
                { title: t('Dock settings…'), run: editDock },
            ],
        });
    }

    /** What can be done with a program, wherever it was right-clicked. */
    function appActions(shortcut: IDesktopShortcut, after?: () => void): IMenuItem[] {
        const isOnDesktop = placed().some((i) => i.key === shortcut.key);
        return [
            isOnDesktop
                ? {
                      title: t('Remove the shortcut from the desktop'),
                      run: (): void => remove(shortcut.key),
                  }
                : {
                      title: t('Add a shortcut to the desktop'),
                      run: (): void => add(shortcut, null),
                  },
            isPinned(shortcut.key)
                ? {
                      title: t('Remove from the Dock'),
                      run: (): void => setDock(unpin(dock, shortcut.key)),
                  }
                : {
                      title: t('Pin to the Dock'),
                      run: (): void => setDock(pinKey(dock, shortcut.key)),
                  },
        ].map((action) => ({
            title: action.title,
            run(): void {
                action.run();
                after?.();
            },
        }));
    }

    function appMenu(shortcut: IDesktopShortcut, at: IPoint): void {
        void openMenu({
            title: shortcut.title,
            at,
            items: [{ title: t('Open'), run: (): void => open(shortcut) }, ...appActions(shortcut)],
        });
    }

    function openApps(): void {
        void openAppsDialog({
            apps,
            isPinned,
            onOpen: open,
            // "Open" is Enter on the tile itself, so the menu only offers the rest.
            onOptions: (shortcut, at, redraw) =>
                void openMenu({ title: shortcut.title, at, items: appActions(shortcut, redraw) }),
        });
    }

    function showPanels(): void {
        view.showPanels(
            panels.filter((p) => !hiddenPanels.includes(p.id)),
            spots,
        );
    }

    function setSpots(next: Spots): void {
        spots = next;
        save();
        showPanels();
    }

    function setHidden(next: string[]): void {
        hiddenPanels = next;
        save();
        showPanels();
    }

    const hidePanel = (id: string): void => setHidden(toggle(hiddenPanels, id));

    function panelMenu(id: string, at: IPoint): void {
        void openMenu({
            title: panels.find((p) => p.id === id)?.title ?? t('Panel'),
            at,
            items: [
                { title: t('Remove this panel'), run: (): void => hidePanel(id) },
                ...(spots[id] !== undefined
                    ? [
                          {
                              title: t('Put back in the right column'),
                              run: (): void => setSpots(dockPanel(spots, id)),
                          },
                      ]
                    : []),
                { title: t('Add or remove other panels'), run: (): void => managePanels(at) },
            ],
        });
    }

    function managePanels(at?: IPoint): void {
        const ids = panels.map((p) => p.id);
        const isClear = ids.every((id) => hiddenPanels.includes(id));
        void openMenu({
            title: t('Desktop panels'),
            at,
            items: [
                ...panels.map((p) => ({
                    title: `${hiddenPanels.includes(p.id) ? t('Add') : t('Remove')}: ${p.title}`,
                    run: (): void => hidePanel(p.id),
                })),
                isClear
                    ? { title: t('Add every panel'), run: (): void => setHidden([]) }
                    : {
                          title: t('Remove every panel (clear desktop)'),
                          run: (): void => setHidden(ids),
                      },
                ...(Object.keys(spots).length > 0
                    ? [
                          {
                              title: t('Put every panel back in the right column'),
                              run: (): void => setSpots({}),
                          },
                      ]
                    : []),
            ],
        });
    }

    function open({ command, route, params }: IDesktopShortcut): void {
        if (command !== undefined) {
            app.commands()
                .find((c) => c.id === command)
                ?.run();
        } else if (route !== undefined) {
            workspace.open(route, params);
        }
    }

    function iconMenu(item: DesktopItem, at: IPoint): void {
        const isApp = apps.some((a) => a.shortcut?.key === item.key);
        void openMenu({
            title: item.title,
            at,
            items: [
                { title: t('Open'), run: (): void => open(item) },
                ...(isApp
                    ? appActions(item)
                    : [{ title: t('Remove from the desktop'), run: (): void => remove(item.key) }]),
            ],
        });
    }

    function desktopMenu(at: IPoint): void {
        void openMenu({
            title: t('Desktop'),
            at,
            items: [
                { title: t('All apps'), run: openApps },
                { title: t('Add a shortcut'), run: chooseShortcut },
                { title: t('Manage panels'), run: (): void => managePanels(at) },
                { title: t('Change the wallpaper'), run: chooseWallpaper },
                { title: t('Tidy up icons'), run: tidyIcons },
            ],
        });
    }

    function chooseShortcut(): void {
        const offered = notOnDesktop([...availableApps(entries), ...records], placed());
        if (offered.length === 0) {
            app.toast(t('Every shortcut is already on the desktop'));
            return;
        }
        void openMenu({
            title: t('Add a shortcut'),
            items: offered.map((shortcut) => ({
                title: joinFacts(
                    [shortcut.title, shortcut.detail ?? ''].filter((text) => text !== ''),
                ),
                run: (): void => {
                    add(shortcut, null);
                    view.focusIcon(shortcut.key);
                },
            })),
        });
    }

    function tidyIcons(): void {
        change(tidy(placed(), view.gridSize()));
    }

    function showWallpaper(): void {
        const preset = presets.find((p) => p.id === wallpaper?.preset);
        const image = wallpaper?.image === undefined ? null : `url("${wallpaper.image}")`;
        view.setWallpaper(preset?.image ?? image);
    }

    /** Keeps the old one when the new one does not fit in storage. */
    function setWallpaper(next: IWallpaper | null): void {
        const previous = wallpaper;
        wallpaper = next;
        if (!save()) wallpaper = previous;
        showWallpaper();
    }

    async function useImage(file: File): Promise<void> {
        if (!file.type.startsWith('image/')) {
            app.toast(t('Only image files can be used'), 'error');
            return;
        }
        try {
            setWallpaper({ image: await readImage(file) });
        } catch {
            app.toast(t('Could not open this image'), 'error');
        }
    }

    function chooseWallpaper(): void {
        void openMenu({
            title: t('Desktop wallpaper'),
            items: [
                { title: t('From the theme'), run: (): void => setWallpaper(null) },
                ...presets.map((p) => ({
                    title: localized(p.label),
                    run: (): void => setWallpaper({ preset: p.id }),
                })),
                { title: t('Choose an image from this computer…'), run: view.pickImage },
            ],
        });
    }

    async function search(): Promise<void> {
        const query = view.query();
        const current = ++ticket;
        const found = query.length >= 2 ? await app.search(query) : [];
        if (current === ticket) view.showResults(found);
    }

    async function refresh(): Promise<void> {
        let data: IDashboard[];
        try {
            data = await Promise.all(app.modules.flatMap((m) => m.dashboard?.(app) ?? []));
        } catch (error) {
            app.toast(messageOf(error), 'error');
            return;
        }
        const lists = data.flatMap((d) => d.lists ?? []);
        records = lists.flatMap((list) => list.items.flatMap((i) => i.shortcut ?? []));
        const stats = data.flatMap((d) => d.stats ?? []);
        panels = [{ id: 'stats', title: t('Today'), stats }, ...lists];
        showPanels();
    }

    view.applyDock(style);
    showDock();

    showWallpaper();
    loadWallpapers()
        .then((list) => {
            presets = list;
            showWallpaper();
        })
        .catch((error: unknown) => app.toast(messageOf(error), 'error'));

    return {
        el: view.el,
        dockEl: view.dockEl,
        showWindows: view.showWindows,
        slotOf: view.slotOf,
        keymap: [
            { keys: ['Alt+A'], label: t('Add a shortcut'), run: chooseShortcut },
            { keys: ['Alt+B'], label: t('Wallpaper'), run: chooseWallpaper },
            {
                keys: ['Alt+P'],
                label: t('Panels'),
                run: (): void => managePanels(),
            },
            { keys: ['Alt+G'], label: t('Tidy up icons'), run: tidyIcons },
        ],
        focusDefault: view.focusSearch,
        onActivate(): void {
            showIcons();
            void refresh();
        },
        chooseWallpaper,
        openApps,
        managePanels,
        editDock,
        pin(shortcut): void {
            items = addItem(
                items ?? defaultItems(entries, view.gridSize()),
                shortcut,
                view.gridSize(),
            );
            if (save())
                app.toast(
                    t('Pinned "{title}" to the desktop', { title: shortcut.title }),
                    'success',
                );
        },
    };
}
