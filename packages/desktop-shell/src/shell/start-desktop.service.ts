/** Puts an application's modules on a desktop: services, shell, windows and the global keys. */
import { createThemeManager } from '@dekui/ui-framework/theme';

import type { IAppModule } from '../core/interfaces/app-module.interface.ts';
import type { IApp } from '../core/interfaces/app.interface.ts';
import type { IBinding } from '../core/interfaces/binding.interface.ts';
import type { ICommand } from '../core/interfaces/command.interface.ts';
import type { IRoute } from '../core/interfaces/route.interface.ts';
import type { IShortcut } from '../core/interfaces/shortcut.interface.ts';
import type { IUserMenuItem } from '../core/interfaces/user-menu-item.interface.ts';
import { createDesktop } from '../desktop/presenter/desktop.presenter.ts';
import type { IDesktop } from '../desktop/presenter/interfaces/desktop.interface.ts';
import { changeLocale, locale, otherLocale } from '../i18n/i18n.util.ts';
import { t } from '../i18n/shell.text.ts';
import { initComposingGuard, initKeyboard, isOverlayOpen } from '../keymap/keyboard.service.ts';
import { openCommandPalette } from '../palette/command-palette.component.ts';
import {
    isAllowed,
    isRouteAllowed,
    offeredBindings,
    offeredDashboards,
    offeredItems,
    offeredLauncher,
    offeredResults,
    shortcutTarget,
} from '../utils/access.util.ts';
import { messageOf } from '../utils/error.util.ts';
import { openDialog } from '../widgets/dialog.component.ts';
import { openMenu } from '../widgets/menu.component.ts';
import { toast } from '../widgets/toast.component.ts';
import { SPACE_COUNT } from '../windows/domain/constants/spaces.constants.ts';
import { NUMBERED_WINDOWS } from '../windows/domain/constants/window-number.constants.ts';
import type { IWindowManager } from '../windows/presenter/interfaces/window-manager.interface.ts';
import { createWindowManager } from '../windows/presenter/window-manager.presenter.ts';
import { openWindowMenu } from '../windows/presenter/window-menu.presenter.ts';
import { answersOf } from './answers.util.ts';
import { openHelp } from './help.component.ts';
import type { IDesktopOptions } from './interfaces/desktop-options.interface.ts';
import { buildServices } from './services.util.ts';
import { wasSeen } from './session-end.util.ts';
import { createShell } from './shell.view.ts';
import { closedCommands, startModules, titleOf } from './start-modules.util.ts';
import { unhandledMessageOf } from './unhandled.util.ts';

export async function startDesktop({
    root,
    id,
    name,
    user,
    modules,
    api,
    signIn = (): void => {
        window.location.reload();
    },
}: IDesktopOptions): Promise<void> {
    // For screen readers, hyphenation and the font of each script.
    document.documentElement.lang = locale;
    document.title = name;
    const storageKey = (key: string): string => `${id}.${key}`;
    const services = buildServices(modules, { api });
    const routes = new Map(
        modules.flatMap((appModule) => appModule.routes ?? []).map((route) => [route.name, route]),
    );

    // Before anything is drawn. Without it the app still works, but plain.
    const themes = await createThemeManager({ storageKey: storageKey('theme') }).catch(
        (error: unknown) => {
            console.error(error);
            return null;
        },
    );

    function reportError(error: unknown): void {
        toast(messageOf(error), 'error');
    }

    /** Over whatever is open, and with one way on: nothing more can be read or saved here. */
    let isSessionEndTold = false;
    async function tellSessionEnd(): Promise<void> {
        if (isSessionEndTold) return;
        isSessionEndTold = true;
        const shownAt = Date.now();
        await openDialog({
            title: t('Your session has ended'),
            body: t('Sign in again to go on. What was not saved in the open windows will be lost.'),
            actions: [
                {
                    label: t('Sign in again'),
                    value: true,
                    isPrimary: true,
                    validate: (): boolean => wasSeen(shownAt, Date.now()),
                },
            ],
            beforeDismiss: () => false,
        });
        isSessionEndTold = false;
        signIn();
    }
    api.whenSessionEnds(() => void tellSessionEnd());

    function refuse(title: string): void {
        toast(t('You have no permission to open {title}', { title }), 'error');
    }

    /** Those that did not start. What they read first is not there, so no page of theirs opens. */
    let closed: IAppModule[] = [];
    const running = (): IAppModule[] => modules.filter((appModule) => !closed.includes(appModule));
    const closedOwnerOf = (route: IRoute): IAppModule | undefined =>
        closed.find(({ routes: pages }) => pages?.includes(route) === true);

    function tellClosed(appModule: IAppModule): void {
        const title = titleOf(appModule);
        toast(t('{title} could not start. Press F5 to try again.', { title }), 'error');
    }

    const commandsOf = (appModule: IAppModule): ICommand[] => {
        const make = (): ICommand[] => appModule.commands?.(app) ?? [];
        if (!closed.includes(appModule)) return make();
        return closedCommands(appModule.launcher ?? [], make, () => {
            tellClosed(appModule);
        });
    };

    const app: IApp = {
        id,
        services,
        launcher: modules.flatMap((appModule) => appModule.launcher ?? []),
        dashboards: async () =>
            offeredDashboards(
                user,
                await answersOf(
                    running().flatMap((appModule) => appModule.dashboard?.(app) ?? []),
                    reportError,
                ),
                routes,
                allCommands(),
            ),
        user,
        isAllowed: (permission) => isAllowed(user, permission),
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
        search: async (query, signal = new AbortController().signal) =>
            offeredResults(
                user,
                (
                    await answersOf(
                        running().flatMap(
                            (appModule) => appModule.search?.(query, app, signal) ?? [],
                        ),
                        reportError,
                        signal,
                    )
                ).flat(),
                routes,
                allCommands(),
            ),
        commands: () => offeredItems(user, allCommands()),
    };

    /** Every command, those the user is not offered included. */
    const allCommands = (): ICommand[] => [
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
            run: (): void => changeLocale(otherLocale(locale)),
        },
        {
            id: 'window.menu',
            title: t('Window menu'),
            detail: t('Move, resize, maximise, change workspace'),
            keys: ['Alt+O'],
            run: (): void => openWindowMenu(workspace),
        },
        ...modules.flatMap(commandsOf),
        ...allUserMenu().map((item) => ({ ...item, detail: t('User menu') })),
        ...themeCommands(),
    ];

    const allUserMenu = (): IUserMenuItem[] =>
        [
            ...running().flatMap((appModule) => appModule.userMenu?.(app) ?? []),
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
    const openUserMenu = (): void =>
        void openMenu({ title: user.fullname, items: offeredItems(user, allUserMenu()) });

    // Before the menu bar is drawn: it opens the palette while the modules are still starting.
    initComposingGuard();
    const shell = createShell(root, {
        appName: name,
        userName: user.fullname,
        onMenu: openUserMenu,
        onPalette: () => palette(),
        onThemes: () => palette(t('Theme')),
        onLanguage: () => changeLocale(otherLocale(locale)),
        onPanels: (at) => desktop.managePanels(at),
        spaceCount: SPACE_COUNT,
        onSpace: (index) => workspace.switchSpace(index),
    });
    const workspace: IWindowManager = createWindowManager({
        screen: shell.screen,
        routes,
        canOpen: (route) => isRouteAllowed(user, route) && closedOwnerOf(route) === undefined,
        onRefused(route) {
            const owner = closedOwnerOf(route);
            if (owner === undefined || !isRouteAllowed(user, route)) refuse(route.title);
            else tellClosed(owner);
        },
        dockSlot: (slot) => desktop.slotOf(slot),
        onChange() {
            const { list, space } = workspace;
            const counts = Array.from(
                { length: SPACE_COUNT },
                (_, i) => list.filter((win) => win.space === i).length,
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
        ...Array.from({ length: NUMBERED_WINDOWS }, (_, i) => ({
            keys: [`Alt+${i + 1}`],
            label: t('Go to window {number}', { number: i + 1 }),
            isHidden: true,
            run: () => workspace.activateIndex(i),
        })),
    ];
    // Page bindings come first so a page can override a global key.
    const bindings = (): IBinding[] =>
        offeredBindings(user, (workspace.active?.page ?? desktop).keymap ?? [], globalKeys());
    const renderStatus = (): void => shell.renderStatus(bindings());

    // Reference data must be there before any form is built.
    shell.showMessage(t('Loading…'));
    const failures = await startModules(modules, (appModule) => appModule.init?.(app));
    closed = failures.map(({ appModule }) => appModule);
    for (const { appModule, error } of failures) {
        console.error(error);
        const words = { title: titleOf(appModule), reason: messageOf(error) };
        toast(t('{title} could not start: {reason}. Press F5 to try again.', words), 'error');
    }
    shell.showMessage('');
    // Commands may need what the modules have just started with.
    app.launcher = offeredLauncher(user, app.launcher, allCommands());

    /** For a saved icon: opens what it points to, or says why not. */
    function openShortcut(shortcut: IShortcut): void {
        const { command, route, params, title } = shortcut;
        switch (shortcutTarget(user, shortcut, routes, allCommands())) {
            case 'MISSING':
                toast(t('{title} is no longer in this application', { title }), 'error');
                break;
            case 'REFUSED':
                // A refused page is named by the workspace, as wherever else it is opened from.
                if (command === undefined && route !== undefined) workspace.open(route, params);
                else refuse(title);
                break;
            case 'OPENABLE':
                if (command !== undefined)
                    app.commands()
                        .find(({ id }) => id === command)
                        ?.run();
                else if (route !== undefined) workspace.open(route, params);
                break;
        }
    }

    const desktop: IDesktop = createDesktop(app, workspace, openShortcut);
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
    // Not prevented: the browser still writes it to the console, where a developer looks.
    window.addEventListener('unhandledrejection', (event) => {
        const message = unhandledMessageOf(event.reason);
        if (message !== null) toast(message, 'error');
    });
    window.addEventListener('beforeunload', (event) => {
        if (workspace.hasDirty()) event.preventDefault();
    });

    const requested = location.hash.replace(/^#\//, '');
    workspace.focusDesktop();
    if (requested !== '') workspace.openPath(requested);
}
