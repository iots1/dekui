import { h } from '../../../core/dom.util.ts';
import { t } from '../../../i18n/shell.text.ts';
import type { Point } from '../../../widgets/menu.component.ts';
import {
    cellsIn,
    directionOf,
    neighbour,
    reachedBy,
    type Cell,
    type Direction,
    type Grid,
} from '../../domain/layout.model.ts';
import type { DesktopItem } from '../../domain/shortcuts.model.ts';
import { isMenuKey, menuPoint } from '../menu-key.util.ts';
import { dragByPointer, glide } from './icon-drag.component.ts';
import { mark } from './mark.component.ts';

interface IconGridOptions {
    onOpen: (item: DesktopItem) => void;
    /** Shift+arrow: one cell that way. */
    onNudge: (key: string, direction: Direction) => void;
    onRemove: (key: string) => void;
    /** Dragged with the pointer to a cell that is free for it. */
    onDrop: (key: string, cell: Cell) => void;
    /** Where a dragged icon is thrown away. */
    bin: { isAt: (x: number, y: number) => boolean; mark: (isOver: boolean) => void };
    onMenu: (item: DesktopItem, at: Point) => void;
    onLeave: () => void;
    onResize: () => void;
    /** What lies over the grid, as it is on screen. */
    cover: () => DOMRect[];
}

export interface IconGrid {
    el: HTMLElement;
    size: () => Grid;
    /** Without a key, the icon that had the keyboard last. */
    focus: (key?: string) => void;
    /** The cell under a pointer position. */
    cellAt: (x: number, y: number) => Cell;
    show: (items: DesktopItem[]) => void;
}

/**
 * The shortcuts. Arrows move between them, Shift+arrows move the icon itself, Delete takes
 * it off, Enter or a double click opens it. Anything typed goes back to the search box through
 * `onLeave`.
 */
export function createIconGrid({
    onOpen,
    onNudge,
    onRemove,
    onDrop,
    bin,
    onMenu,
    onLeave,
    onResize,
    cover,
}: IconGridOptions): IconGrid {
    let items: DesktopItem[] = [];
    let buttons = new Map<string, HTMLButtonElement>();
    let current: string | null = null;
    let cancelDrag: (() => void) | null = null;
    /** Shows the cell a dragged icon would land in. */
    const slot = h('div', { class: 'icons__slot', 'aria-hidden': 'true' });

    const el = h('div', { class: 'icons', role: 'toolbar', 'aria-label': t('Desktop shortcuts') });

    /** The cells the stylesheet laid out: how many, and how big. */
    function measure(): Grid & { width: number; height: number } {
        const style = getComputedStyle(el);
        // The first track of each is the size of a cell.
        if (el.clientWidth === 0) return { cols: 6, rows: 5, width: 1, height: 1 };
        const width = Number.parseFloat(style.gridTemplateColumns);
        const height = Number.parseFloat(style.gridTemplateRows);
        return {
            cols: cellsIn(el.clientWidth, width),
            rows: cellsIn(el.clientHeight, height),
            width,
            height,
        };
    }

    const size = (): Grid => {
        const { cols, rows, width, height } = measure();
        if (el.clientWidth === 0) return { cols, rows };
        const origin = el.getBoundingClientRect();
        const reached = cover().map((box) =>
            reachedBy(
                {
                    left: box.left - origin.left,
                    top: box.top - origin.top,
                    right: box.right - origin.left,
                    bottom: box.bottom - origin.top,
                },
                { width, height },
            ),
        );
        return { cols, rows, isCovered: (cell) => reached.some((isUnder) => isUnder(cell)) };
    };

    function setCurrent(key: string | null): void {
        current = key !== null && buttons.has(key) ? key : (items[0]?.key ?? null);
        for (const [k, button] of buttons) button.tabIndex = k === current ? 0 : -1;
    }

    function focus(key: string | null = current): void {
        setCurrent(key);
        if (current !== null) buttons.get(current)?.focus();
    }

    const place = (element: HTMLElement, { col, row }: Cell): void => {
        element.style.gridColumn = String(col + 1);
        element.style.gridRow = String(row + 1);
    };

    /** The icon again, sized as the one it was taken from: outside the grid it has no cell. */
    function picture(item: DesktopItem, source: HTMLElement): HTMLElement {
        const copy = h(
            'div',
            { class: 'icon icon--ghost', 'aria-hidden': 'true' },
            mark(item),
            h('span', { class: 'icon__title' }, item.title),
        );
        const { padding, gap } = getComputedStyle(source);
        Object.assign(copy.style, { padding, gap });
        const [tile, title] = [...source.children].map((child) => getComputedStyle(child));
        const [copiedTile, copiedTitle] = copy.querySelectorAll<HTMLElement>(':scope > *');
        if (tile !== undefined && copiedTile !== undefined) {
            Object.assign(copiedTile.style, { width: tile.width, height: tile.height });
        }
        if (title !== undefined && copiedTitle !== undefined) {
            copiedTitle.style.fontSize = title.fontSize;
        }
        return copy;
    }

    function drag(item: DesktopItem, source: HTMLElement, press: PointerEvent): void {
        if (press.button !== 0) return;
        // Measured once: nothing that shapes the grid moves while an icon is in the hand.
        const grid = size();
        const { width, height } = measure();
        const origin = el.getBoundingClientRect();
        const target = (x: number, y: number): Cell | null => {
            const within = (value: number, count: number): number =>
                Math.max(0, Math.min(Math.floor(value), count - 1));
            const cell = {
                col: within((x - origin.left) / width, grid.cols),
                row: within((y - origin.top) / height, grid.rows),
            };
            return grid.isCovered?.(cell) === true ? null : cell;
        };
        cancelDrag = dragByPointer(press, {
            source,
            picture: () => picture(item, source),
            over(x, y): void {
                const isBin = bin.isAt(x, y);
                bin.mark(isBin);
                const cell = isBin ? null : target(x, y);
                if (cell === null) {
                    slot.remove();
                    return;
                }
                place(slot, cell);
                if (slot.parentElement !== el) el.append(slot);
            },
            drop(x, y): HTMLElement | null {
                if (bin.isAt(x, y)) {
                    onRemove(item.key);
                    return null;
                }
                const cell = target(x, y);
                if (cell !== null) onDrop(item.key, cell);
                return buttons.get(item.key) ?? null;
            },
            end(): void {
                cancelDrag = null;
                slot.remove();
                bin.mark(false);
            },
        });
    }

    function icon(item: DesktopItem): HTMLButtonElement {
        const button: HTMLButtonElement = h(
            'button',
            {
                type: 'button',
                class: 'icon',
                title: item.detail,
                onpointerdown: (event) => drag(item, button, event),
                // A mouse click only selects; `detail` is 0 when Enter or Space made the click.
                onclick(event) {
                    if (event.detail === 0) onOpen(item);
                    else button.focus();
                },
                ondblclick: () => onOpen(item),
                onfocus: () => setCurrent(item.key),
                oncontextmenu: (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onMenu(item, menuPoint(button, event));
                },
                onkeydown: (event) => {
                    if (!isMenuKey(event)) return;
                    event.preventDefault();
                    onMenu(item, menuPoint(button));
                },
            },
            mark(item),
            h('span', { class: 'icon__title' }, item.title),
        );
        place(button, item);
        return button;
    }

    el.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && cancelDrag !== null) {
            event.preventDefault();
            cancelDrag();
            return;
        }
        if (event.ctrlKey || event.metaKey || event.altKey || current === null) return;
        const direction = directionOf(event.key);
        if (direction !== null) {
            event.preventDefault();
            if (event.shiftKey) {
                onNudge(current, direction);
                return;
            }
            const next = neighbour(items, current, direction);
            if (next !== null) focus(next);
            else if (event.key === 'ArrowUp') onLeave();
        } else if (event.key === 'Delete' || event.key === 'Backspace') {
            event.preventDefault();
            onRemove(current);
        } else if (event.key === 'Escape') {
            event.preventDefault();
            onLeave();
        } else if (event.key.length === 1 && event.key !== ' ') {
            onLeave(); // not prevented, so the character lands in the search box
        }
    });

    new ResizeObserver(() => {
        if (el.clientWidth > 0) onResize();
    }).observe(el);

    return {
        el,
        size,
        focus,
        cellAt(x, y): Cell {
            const box = el.getBoundingClientRect();
            const { width, height } = measure();
            return {
                col: Math.max(0, Math.floor((x - box.left + el.scrollLeft) / width)),
                row: Math.max(0, Math.floor((y - box.top + el.scrollTop) / height)),
            };
        },
        show(next): void {
            const hadFocus = el.contains(document.activeElement);
            // Where each icon that changes cell was, so that it can slide from there.
            const moving = next.flatMap((item) => {
                const old = items.find((i) => i.key === item.key);
                const button = buttons.get(item.key);
                const isMoved = old !== undefined && (old.col !== item.col || old.row !== item.row);
                return isMoved && button !== undefined
                    ? [{ key: item.key, from: button.getBoundingClientRect() }]
                    : [];
            });
            items = next;
            buttons = new Map(items.map((item) => [item.key, icon(item)]));
            el.replaceChildren(...buttons.values());
            for (const { key, from } of moving) {
                const button = buttons.get(key);
                if (button === undefined) continue;
                const to = button.getBoundingClientRect();
                const slide = glide(button, { x: from.left - to.left, y: from.top - to.top });
                void slide.finished.finally(() => slide.cancel());
            }
            setCurrent(current);
            if (hadFocus) focus();
        },
    };
}
