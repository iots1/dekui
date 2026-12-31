/** Puts an application's modules on a desktop: services, shell, windows and the global keys. */
import { createThemeManager } from '@dekui/ui-framework/theme';

import type { IApp } from '../core/interfaces/app.interface.ts';
import type { IBinding } from '../core/interfaces/binding.interface.ts';
import type { ICommand } from '../core/interfaces/command.interface.ts';
import type { Services } from '../core/interfaces/services.interface.ts';
import type { IUserMenuItem } from '../core/interfaces/user-menu-item.interface.ts';
import { createDesktop } from '../desktop/presenter/desktop.presenter.ts';
import type { IDesktop } from '../desktop/presenter/interfaces/desktop.interface.ts';
import { changeLocale, locale } from '../i18n/i18n.util.ts';
import { t } from '../i18n/shell.text.ts';
import { initKeyboard, isOverlayOpen } from '../keymap/keyboard.service.ts';
import { openCommandPalette } from '../palette/command-palette.component.ts';
import { messageOf } from '../utils/error.util.ts';
import { openDialog } from '../widgets/dialog.component.ts';
import { openMenu } from '../widgets/menu.component.ts';
import { toast } from '../widgets/toast.component.ts';
import { SPACE_COUNT } from '../windows/domain/constants/spaces.constants.ts';
import type { IWindowManager } from '../windows/presenter/interfaces/window-manager.interface.ts';
import { createWindowManager } from '../windows/presenter/window-manager.presenter.ts';
import { openWindowMenu } from '../windows/presenter/window-menu.presenter.ts';
import { openHelp } from './help.component.ts';
import type { IDesktopOptions } from './interfaces/desktop-options.interface.ts';
import { createShell } from './shell.view.ts';

export async function startDesktop({
    root,
    id,
    name,
    user,
    modules,
    api,
}: IDesktopOptions): Promise<void> {
    // For screen readers, hyphenation and the font of each script.
    document.documentElement.lang = locale;
    document.title = name;
    const storageKey = (key: string): string => `${id}.${key}`;
    // A module adds to `Services` just what its services() makes, so together they are all there.
    const services = modules.reduce<object>(
        (all, m) => ({
            ...all,
            ...m.services?.({ api }),
        }),
        {},
    ) as Services;
    const routes = new Map(modules.flatMap((m) => m.routes ?? []).map((r) => [r.name, r]));

    // Before anything is drawn. Without it the app still works on the CSS fallbacks.
    const themes = await createThemeManager({ storageKey: storageKey('theme') }).catch(
        (error: unknown) => {
            console.error(error);
            return null;
        },
    );

    function reportError(error: unknown): [] {
        toast(messageOf(error), 'error');
        return [];
    }

    const app: IApp = {
        id,
        services,
        launcher: modules.flatMap((m) => m.launcher ?? []),
        dashboards: () => Promise.all(modules.flatMap((m) => m.dashboard?.(app) ?? [])),
        user,
        toast,
        dialog: openDialog,
        // These two are made further down, out of what is here.
        get workspace() {
            return workspace;
        },
        get desktop() {
            return desktop;
        },
        /** Records found across modules, for the desktop's search box and the command palette. */
        search: async (query) =>
            (
                await Promise.all(
                    modules.flatMap((m) => m.search?.(query, app).catch(reportError) ?? []),
                )
            ).flat(),
        commands: () => [
            {
                id: 'desktop.show',
                title: t('Desktop'),
                detail: t('Workspace'),
                keys: ['Alt+H'],
                run: (): void => workspace.toggleDesktop(),
            },
            {
                id: 'dock.settings',
                title: t('Dock settings'),
                detail: t('Auto-hide, icon size, magnification'),
                run: (): void => desktop.editDock(),
            },
            {
                id: 'apps.all',
                title: t('All apps'),
                detail: t('Open, pin to the Dock or put on the desktop'),
                keys: ['Alt+L'],
                run: (): void => desktop.openApps(),
            },
            {
                id: 'language',
                title: t('Language'),
                detail: locale === 'th' ? 'English' : 'ภาษาไทย',
                run: (): void => changeLocale(locale === 'th' ? 'en' : 'th'),
            },
            {
                id: 'window.menu',
                title: t('Window menu'),
                detail: t('Move, resize, maximise, change workspace'),
                keys: ['Alt+O'],
                run: (): void => openWindowMenu(workspace),
            },
            ...modules.flatMap((m) => m.commands?.(app) ?? []),
            ...userMenu().map((item) => ({ ...item, detail: t('User menu') })),
            ...themeCommands(),
        ],
    };

    const userMenu = (): IUserMenuItem[] =>
        [
            ...modules.flatMap((m) => m.userMenu?.(app) ?? []),
            {
                id: 'desktop.wallpaper',
                order: 30,
                title: t('Change the wallpaper'),
                run: (): void => desktop.chooseWallpaper(),
            },
            {
                id: 'dock.settings',
                order: 31,
                title: t('Dock settings'),
                run: (): void => desktop.editDock(),
            },
        ].sort((a, b) => a.order - b.order);
    const openUserMenu = (): void => void openMenu({ title: user.fullname, items: userMenu() });

    const shell = createShell(root, {
        appName: name,
        userName: user.fullname,
        onMenu: openUserMenu,
        onPalette: () => palette(),
        onThemes: () => palette(t('Theme')),
        onLanguage: () => changeLocale(locale === 'th' ? 'en' : 'th'),
        onPanels: (at) => desktop.managePanels(at),
        spaceCount: SPACE_COUNT,
        onSpace: (index) => workspace.switchSpace(index),
    });
    const workspace: IWindowManager = createWindowManager({
        screen: shell.screen,
        routes,
        dockSlot: (slot) => desktop.slotOf(slot),
        onChange() {
            const { list, space } = workspace;
            const counts = Array.from(
                { length: SPACE_COUNT },
                (_, i) => list.filter((w) => w.space === i).length,
            );
            shell.renderSpaces(space, counts);
            desktop.showWindows(list);
            renderStatus();
        },
        onDesktop({ isByPointer }) {
            // A click on the desktop is already on its way to something: leave it in place.
            if (isByPointer) return;
            desktop.onActivate();
            desktop.focusDefault();
        },
        makeContext: (win, params) => ({
            ...app,
            params,
            win,
            isActive: () => workspace.active === win,
            setTitle(title): void {
                win.title = title;
                workspace.refreshTitles();
            },
            /** Call when dirty state or available shortcuts change. */
            refresh: () => workspace.refreshTitles(),
        }),
    });

    const themeCommands = (): ICommand[] =>
        (themes?.list() ?? []).map((theme) => ({
            id: `theme.${theme.id}`,
            title: `${t('Theme')}: ${theme.label}`,
            detail: theme.id === themes?.current ? t('In use') : t('Change the look'),
            run: () => themes?.apply(theme.id),
        }));
    const palette = (query?: string): void =>
        void openCommandPalette({ commands: app.commands(), search: app.search, query });

    const globalKeys = (): IBinding[] => [
        { keys: ['F1'], label: t('Help'), run: () => openHelp(bindings()) },
        { keys: ['Alt+0'], label: t('User menu'), run: openUserMenu },
        ...app
            .commands()
            .flatMap(({ keys, title, run }) =>
                keys === undefined ? [] : [{ keys, label: title, run }],
            ),
        { keys: ['Mod+K'], label: t('Commands'), run: (): void => palette() },
        { keys: ['Alt+W'], label: t('Close window'), isHidden: true, run: () => workspace.close() },
        ...Array.from({ length: SPACE_COUNT }, (_, i) => ({
            keys: [`Alt+Shift+${i + 1}`],
            label: `${t('Workspace')} ${i + 1}`,
            isHidden: true,
            run: () => workspace.switchSpace(i),
        })),
        ...Array.from({ length: 9 }, (_, i) => ({
            keys: [`Alt+${i + 1}`],
            label: t('Go to window {number}', { number: i + 1 }),
            isHidden: true,
            run: () => workspace.activateIndex(i),
        })),
    ];
    // Page bindings come first so a page can override a global key.
    const bindings = (): IBinding[] => [
        ...((workspace.active?.page ?? desktop).keymap ?? []),
        ...globalKeys(),
    ];
    const renderStatus = (): void => shell.renderStatus(bindings());

    // Reference data must be there before any form is built.
    shell.showMessage(t('Loading…'));
    try {
        await Promise.all(modules.flatMap((m) => m.init?.(app) ?? []));
    } catch (error) {
        shell.showMessage(
            t('Could not start: {reason}. Press F5 to try again.', { reason: messageOf(error) }),
        );
        throw error;
    }
    shell.showMessage('');

    const desktop: IDesktop = createDesktop(app, workspace);
    shell.mount(desktop.el, desktop.dockEl);
    // Clicking or tabbing to the desktop gives it the keyboard.
    for (const type of ['pointerdown', 'focusin']) {
        desktop.el.addEventListener(type, () => workspace.focusDesktop({ isByPointer: true }));
    }
    window.addEventListener('resize', () => {
        workspace.fit();
    });
    initKeyboard(bindings);

    window.addEventListener('hashchange', () => {
        if (isOverlayOpen()) return;
        const path = location.hash.replace(/^#\//, '');
        if (path === '') workspace.focusDesktop();
        else workspace.openPath(path);
    });
    // A file dropped outside a drop target would otherwise make the browser leave the app.
    for (const type of ['dragover', 'drop']) {
        window.addEventListener(type, (event) => {
            if (!event.defaultPrevented) event.preventDefault();
        });
    }
    window.addEventListener('beforeunload', (event) => {
        if (workspace.hasDirty()) event.preventDefault();
    });

    const requested = location.hash.replace(/^#\//, '');
    workspace.focusDesktop();
    if (requested !== '') workspace.openPath(requested);
}
