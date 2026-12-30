import { h } from '../../../core/dom.util.ts';
import { t } from '../../../i18n/shell.text.ts';
import { glyph } from '../../../widgets/glyph.component.ts';
import type { Point } from '../../../widgets/menu.component.ts';
import type { WindowEntry } from '../../../windows/domain/geometry.model.ts';
import type { DockSettings } from '../../domain/dock.model.ts';
import type { DesktopShortcut, ProgramTile } from '../../domain/shortcuts.model.ts';
import { dragDocked, dragShortcut, dropped } from '../drag.util.ts';
import { isMenuKey, menuPoint } from '../menu-key.util.ts';
import { mark } from './mark.component.ts';

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };

interface DockCallbacks {
    onLaunch: (shortcut: DesktopShortcut) => void;
    onMore: () => void;
    onMenu: (shortcut: DesktopShortcut, at: Point) => void;
    onUnpin: (key: string) => void;
    onSettings: () => void;
    /** Right-click on the dock itself. */
    onBackground: (at: Point) => void;
    onWindow: (id: string) => void;
    /** A desktop icon was dropped on the bin. */
}

export interface Dock {
    /** For an icon dragged with the pointer, which raises no drag events on the bin. */
    isBinAt: (x: number, y: number) => boolean;
    markBin: (isOver: boolean) => void;
    el: HTMLElement;
    apply: (settings: DockSettings) => void;
    /** Where a window's entry is on screen, or null. */
    slotOf: (id: string) => DOMRect | null;
    /** The programs in pinned order. */
    showApps: (apps: ProgramTile<DesktopShortcut>[]) => void;
    showWindows: (list: WindowEntry[]) => void;
}

/**
 * The pinned programs, "more" for the rest, every open window, and a bin. ←→ move along it,
 * Delete unpins, right-click (Shift+F10) offers the same and more. Dragging a program onto
 * the desktop makes a shortcut; onto the bin unpins it. It floats at the bottom, and can hide
 * until the pointer reaches the edge or the keyboard reaches into it.
 */
export function createDock(on: DockCallbacks): Dock {
    const { onLaunch, onMore, onMenu, onUnpin, onSettings, onBackground } = on;
    const { onWindow } = on;
    const programs = h('div', { class: 'dock__programs' });
    const more = h(
        'button',
        { type: 'button', class: 'dock__item', title: t('All apps'), onclick: () => onMore() },
        mark({ icon: 'dots', color: 'peach' }),
        h('span', { class: 'dock__label' }, t('More')),
    );
    const gear = h(
        'button',
        {
            type: 'button',
            class: 'dock__item',
            title: t('Dock settings'),
            onclick: () => onSettings(),
        },
        mark({ icon: 'settings' }),
        h('span', { class: 'dock__label' }, t('Settings')),
    );
    const windows = h('div', { class: 'dock__windows' });
    const bin = h(
        'div',
        {
            class: 'dock__bin',
            title: t('Drag a shortcut or a Dock app here to remove it'),
            ondragover: (event) => event.preventDefault(),
            ondrop: (event) => {
                event.preventDefault();
                event.stopPropagation();
                const { dockKey } = dropped(event);
                if (dockKey !== null) onUnpin(dockKey);
            },
        },
        h('span', { class: 'tile__mark tile__mark--off', 'aria-hidden': 'true' }, glyph('trash')),
        h('span', { class: 'dock__label' }, t('Trash')),
    );
    const el = h(
        'nav',
        {
            class: 'dock',
            'aria-label': 'Dock',
            // Programs have their own menu; anywhere else on the dock is about the dock.
            oncontextmenu: (event) => {
                event.preventDefault();
                const { target } = event;
                if (target instanceof Element && target.closest('[data-key]') !== null) return;
                onBackground({ x: event.clientX, y: event.clientY });
            },
        },
        programs,
        more,
        gear,
        windows,
        bin,
    );
    const bar = h('div', { class: 'dock-bar' }, el);

    const items = (): HTMLButtonElement[] => [...el.querySelectorAll('button')];
    function roam(target: HTMLButtonElement): void {
        for (const item of items()) item.tabIndex = item === target ? 0 : -1;
    }

    function program({ entry, shortcut }: ProgramTile<DesktopShortcut>): HTMLButtonElement {
        const button: HTMLButtonElement = h(
            'button',
            {
                type: 'button',
                class: 'dock__item',
                draggable: true,
                title: entry.detail,
                dataset: { key: shortcut.key },
                ondragstart: (event) => {
                    dragShortcut(event, shortcut);
                    dragDocked(event, shortcut.key);
                },
                onclick: () => onLaunch(shortcut),
                oncontextmenu: (event) => {
                    event.preventDefault();
                    onMenu(shortcut, menuPoint(button, event));
                },
                onkeydown: (event) => {
                    if (isMenuKey(event)) onMenu(shortcut, menuPoint(button));
                    else if (event.key === 'Delete' || event.key === 'Backspace')
                        onUnpin(shortcut.key);
                    else return;
                    event.preventDefault();
                },
            },
            mark(entry),
            h('span', { class: 'dock__label' }, entry.title),
        );
        return button;
    }

    el.addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const step = STEPS[event.key];
        if (step === undefined) return;
        event.preventDefault();
        const list = items();
        const at = list.findIndex((item) => item === event.target);
        const next = list[(at + step + list.length) % list.length];
        if (next === undefined) return;
        roam(next);
        next.focus();
    });

    return {
        el: bar,
        isBinAt: (x, y): boolean => {
            const at = document.elementFromPoint(x, y);
            return at !== null && bin.contains(at);
        },
        markBin: (isOver): void => {
            bin.classList.toggle('is-over', isOver);
        },
        apply({ is_auto_hidden, has_magnification, icon_size, dock_size }): void {
            bar.classList.toggle('dock-bar--auto', is_auto_hidden);
            el.classList.toggle('dock--magnify', has_magnification);
            el.style.setProperty('--size-dock-icon', `${icon_size / 16}rem`);
            el.style.setProperty('--space-dock-pad', `${dock_size / 16}rem`);
        },
        slotOf: (id) =>
            windows.querySelector(`[data-window="${id}"]`)?.getBoundingClientRect() ?? null,
        showApps(apps): void {
            const at = items().findIndex((item) => item === document.activeElement);
            programs.replaceChildren(...apps.map(program));
            const next = items()[Math.max(0, at)] ?? more;
            roam(next);
            if (at >= 0) next.focus();
        },
        showWindows(list): void {
            el.classList.toggle(
                'dock--compact',
                list.some((w) => w.index >= 0),
            );
            windows.replaceChildren(
                ...list.map((win) =>
                    h(
                        'button',
                        {
                            type: 'button',
                            class: `dock__window ${win.isMinimized ? 'dock__window--minimized' : ''}`,
                            title: win.isMinimized ? t('Minimised: click to open') : win.title,
                            dataset: { window: win.id },
                            tabindex: -1,
                            'aria-current': String(win.isActive),
                            onmousedown: (event) => event.preventDefault(),
                            onclick: () => onWindow(win.id),
                        },
                        win.index >= 0 && win.index < 9 ? h('kbd', {}, win.index + 1) : null,
                        h('span', {}, win.title),
                        win.index < 0
                            ? h('small', {}, t('Space {number}', { number: win.space + 1 }))
                            : null,
                        win.isDirty ? h('span', { class: 'window__dirty' }, '●') : null,
                    ),
                ),
            );
        },
    };
}
