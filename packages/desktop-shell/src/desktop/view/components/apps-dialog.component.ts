import { h } from '../../../core/dom.util.ts';
import { t } from '../../../i18n/shell.text.ts';
import { finishDialog, openDialog } from '../../../widgets/dialog.component.ts';
import type { Point } from '../../../widgets/menu.component.ts';
import { findEntries } from '../../domain/dock.model.ts';
import type { DesktopShortcut, ProgramTile } from '../../domain/shortcuts.model.ts';
import { dragShortcut } from '../drag.util.ts';
import { isMenuKey, menuPoint } from '../menu-key.util.ts';
import { mark } from './mark.component.ts';

interface AppsDialogOptions {
    apps: ProgramTile[];
    isPinned: (key: string) => boolean;
    onOpen: (shortcut: DesktopShortcut) => void;
    /** `redraw` shows what the choice changed. */
    onOptions: (shortcut: DesktopShortcut, at: Point, redraw: () => void) => void;
}

/**
 * Every program in one place. Type to narrow, ↓ into the tiles, arrows move, Enter opens,
 * right-click (Shift+F10) for what else can be done with one.
 */
export function openAppsDialog({
    apps,
    isPinned,
    onOpen,
    onOptions,
}: AppsDialogOptions): Promise<unknown> {
    const input = h('input', {
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        class: 'apps__search',
        'aria-label': t('Search apps'),
        placeholder: t('Search apps'),
    });
    const grid = h('div', { class: 'apps__grid', role: 'toolbar', 'aria-label': t('All apps') });
    const empty = h('p', { class: 'empty', hidden: true }, t('No apps match'));
    const body = h('div', { class: 'apps' }, input, grid, empty);
    let shown = apps;

    const tiles = (): HTMLButtonElement[] => [...grid.querySelectorAll('button')];

    function launch({ shortcut }: ProgramTile): void {
        if (shortcut === null) return;
        finishDialog(body, null);
        onOpen(shortcut);
    }

    function options({ shortcut }: ProgramTile, at: Point): void {
        if (shortcut !== null) onOptions(shortcut, at, draw);
    }

    function tile(app: ProgramTile): HTMLButtonElement {
        const { entry, shortcut } = app;
        const button: HTMLButtonElement = h(
            'button',
            {
                type: 'button',
                class: 'apps__item',
                tabindex: -1,
                title: entry.detail,
                draggable: false,
                'aria-disabled': shortcut === null ? 'true' : 'false',
                onclick: () => launch(app),
                ondragstart: (event) => {
                    if (shortcut !== null) dragShortcut(event, shortcut);
                },
                oncontextmenu: (event) => {
                    event.preventDefault();
                    options(app, menuPoint(button, event));
                },
                onkeydown: (event) => {
                    if (!isMenuKey(event)) return;
                    event.preventDefault();
                    options(app, menuPoint(button));
                },
            },
            mark(entry),
            h('span', { class: 'apps__title' }, entry.title),
            h('small', {}, shortcut !== null && isPinned(shortcut.key) ? t('In the Dock') : ''),
        );
        return button;
    }

    /** Redraw after a search or a change to the dock, keeping the caret where it was. */
    function draw(): void {
        const at = tiles().findIndex((t) => t === document.activeElement);
        const wanted = new Set(
            findEntries(
                apps.map((a) => a.entry),
                input.value,
            ),
        );
        shown = apps.filter((a) => wanted.has(a.entry));
        grid.replaceChildren(...shown.map(tile));
        empty.hidden = shown.length > 0;
        const [first] = tiles();
        if (first !== undefined) first.tabIndex = 0;
        if (at >= 0) tiles()[at]?.focus();
    }

    function move(from: number, key: string): void {
        const list = tiles();
        const perRow = list.filter((t) => t.offsetTop === list[0]?.offsetTop).length;
        const steps: Record<string, number> = {
            ArrowRight: 1,
            ArrowLeft: -1,
            ArrowDown: perRow,
            ArrowUp: -perRow,
        };
        const next = list[from + (steps[key] ?? 0)];
        if (next !== undefined) next.focus();
        else if (key === 'ArrowUp') input.focus();
    }

    input.addEventListener('input', draw);
    input.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            tiles()[0]?.focus();
        } else if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            const [first] = shown;
            if (first !== undefined) launch(first);
        }
    });
    grid.addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        if (event.key.startsWith('Arrow')) {
            event.preventDefault();
            move(
                tiles().findIndex((t) => t === event.target),
                event.key,
            );
        } else if (event.key.length === 1 && event.key !== ' ') {
            input.focus(); // not prevented, so the character lands in the search box
        }
    });

    draw();
    const closed = openDialog({ title: t('All apps'), body, className: 'dialog--apps' });
    input.focus();
    return closed;
}
