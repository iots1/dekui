import { h } from '../../../core/dom.util.ts';
import { locale } from '../../../i18n/i18n.util.ts';
import { t } from '../../../i18n/shell.text.ts';
import { renderResult } from '../../../palette/command-palette.component.ts';
import { glyph } from '../../../widgets/glyph.component.ts';
import type { Point } from '../../../widgets/menu.component.ts';
import { directionOf } from '../../domain/layout.model.ts';
import type { Spot, Spots } from '../../domain/panels.model.ts';
import type { DesktopShortcut } from '../../domain/shortcuts.model.ts';
import { dragShortcut } from '../drag.util.ts';
import { isMenuKey, menuPoint } from '../menu-key.util.ts';

/** A record that can be opened, and dragged onto the desktop when it has a shortcut. */
export interface FoundRecord {
    title: string;
    detail?: string;
    shortcut?: DesktopShortcut;
    run: () => unknown;
}

interface PanelStat {
    label: string;
    value: number;
}

/** Shows either numbers or records; `empty` is the text for no records. */
export type PanelData = { id: string; title: string } & (
    { stats: PanelStat[] } | { stats?: undefined; items: FoundRecord[]; empty: string }
);

interface WidgetsOptions {
    onHide: (id: string) => void;
    onMenu: (id: string, at: Point) => void;
    onPlace: (id: string, spot: Spot) => void;
    onReturn: (id: string) => void;
    /** The desktop's rect. */
    bounds: () => DOMRect;
}

export interface Widgets {
    el: HTMLElement;
    /** The panels to show, in order, and the spots of the ones placed by hand. */
    show: (list: PanelData[], spots: Spots) => void;
}

interface DrawnPanel {
    section: HTMLElement;
    body: HTMLElement;
}

const STEP = 24; // pixels per Shift+arrow
const SLACK = 4; // a press that moves less than this is a click, not a drag

/**
 * Today's numbers and lists. They stack down the right side until dragged by their title to
 * anywhere on the desktop; Shift+arrows move the focused title, Home puts it back. Each can be
 * put away with its ×, and the menu bar brings it back. A record with a shortcut can be
 * dragged onto the desktop.
 */
export function createWidgets({
    onHide,
    onMenu,
    onPlace,
    onReturn,
    bounds,
}: WidgetsOptions): Widgets {
    const panels = h('div', { class: 'desktop__panels' });
    const el = h('aside', { class: 'desktop__widgets', 'aria-label': t('Today') }, panels);
    const made = new Map<string, DrawnPanel>(); // by panel id; kept, so focus and a drag survive a refresh

    const stat = (s: PanelStat): HTMLElement =>
        h(
            'div',
            {},
            h('dt', {}, s.label),
            h('dd', {}, s.value.toLocaleString(locale === 'th' ? 'th-TH' : 'en-GB')),
        );

    const row = ({ shortcut, ...item }: FoundRecord): HTMLElement =>
        h(
            'li',
            {},
            h(
                'button',
                {
                    type: 'button',
                    draggable: shortcut !== undefined,
                    ondragstart: (event) => {
                        if (shortcut !== undefined) dragShortcut(event, shortcut);
                    },
                    onclick: item.run,
                },
                renderResult(item),
            ),
        );

    function content(list: PanelData): HTMLElement {
        if (list.stats !== undefined) return h('dl', { class: 'stats' }, list.stats.map(stat));
        return list.items.length > 0
            ? h('ul', { class: 'linklist' }, list.items.map(row))
            : h('p', { class: 'empty' }, list.empty);
    }

    /** Where the panel is now, plus a move, held inside the desktop. */
    function moved(section: HTMLElement, dx: number, dy: number): Spot {
        const desk = bounds();
        const box = section.getBoundingClientRect();
        const within = (value: number, size: number, room: number): number =>
            Math.max(0, Math.min(value, room - size));
        return {
            x: within(box.left - desk.left + dx, box.width, desk.width),
            y: within(box.top - desk.top + dy, box.height, desk.height),
        };
    }

    function put(section: HTMLElement, spot: Spot | undefined): void {
        section.classList.toggle('desktop__panel--floating', spot !== undefined);
        if (spot === undefined) {
            section.style.left = '';
            section.style.top = '';
            section.style.maxHeight = '';
            return;
        }
        // A smaller screen than the one it was placed on: it moves in, then scrolls inside,
        // so that nothing focused in it is ever off the desktop.
        const top = `min(${spot.y}px, calc(100% - var(--size-panel-min)))`;
        section.style.left = `min(${spot.x}px, calc(100% - var(--size-aside)))`;
        section.style.top = top;
        section.style.maxHeight = `min(70%, calc(100% - ${top}))`;
    }

    function drag(
        section: HTMLElement,
        handle: HTMLElement,
        id: string,
        event: PointerEvent,
    ): void {
        if (event.button !== 0) return;
        const start = { x: event.clientX, y: event.clientY };
        const box = section.getBoundingClientRect();
        const grab = { x: start.x - box.left, y: start.y - box.top };
        let spot: Spot | null = null;
        const move = (e: PointerEvent): void => {
            if (spot === null && Math.hypot(e.clientX - start.x, e.clientY - start.y) < SLACK)
                return;
            const now = section.getBoundingClientRect();
            spot = moved(section, e.clientX - grab.x - now.left, e.clientY - grab.y - now.top);
            put(section, spot);
        };
        const stop = (): void => {
            handle.removeEventListener('pointermove', move);
            handle.removeEventListener('pointerup', stop);
            handle.removeEventListener('pointercancel', stop);
            if (spot !== null) onPlace(id, spot);
        };
        handle.setPointerCapture(event.pointerId);
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', stop);
        handle.addEventListener('pointercancel', stop);
    }

    function panel({ id, title }: PanelData): DrawnPanel {
        const body = h('div', {});
        const handle: HTMLElement = h(
            'h2',
            {
                tabindex: 0,
                class: 'desktop__panel-handle',
                title: t('Drag to move (Shift+arrows, Home to put back)'),
                onpointerdown: (event) => drag(section, handle, id, event),
                onkeydown: (event) => {
                    const direction = event.shiftKey ? directionOf(event.key) : null;
                    if (isMenuKey(event)) onMenu(id, menuPoint(section));
                    else if (event.key === 'Home') onReturn(id);
                    else if (direction !== null) {
                        const [dx, dy] = direction;
                        onPlace(id, moved(section, dx * STEP, dy * STEP));
                    } else return;
                    event.preventDefault();
                },
            },
            title,
        );
        const section: HTMLElement = h(
            'section',
            {
                class: 'panel',
                'aria-label': title,
                // The browser leaves a half-hidden row where it is. Keyboard only: scrolling
                // under a mouse press would move the row away from the click.
                onfocusin: ({ target }) => {
                    if (target instanceof Element && target.matches(':focus-visible'))
                        target.scrollIntoView({ block: 'nearest' });
                },
                oncontextmenu: (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onMenu(id, menuPoint(section, event));
                },
            },
            h(
                'header',
                { class: 'desktop__panel-head' },
                handle,
                h(
                    'button',
                    {
                        type: 'button',
                        class: 'desktop__panel-close',
                        title: t('Remove this panel'),
                        'aria-label': t('Remove the {title} panel', { title }),
                        onclick: () => onHide(id),
                    },
                    glyph('x'),
                ),
            ),
            body,
        );
        return { section, body };
    }

    return {
        el,
        show(list, spots): void {
            const sections = list.map((p) => {
                const drawn = made.get(p.id) ?? panel(p);
                made.set(p.id, drawn);
                const { section, body } = drawn;
                body.replaceChildren(content(p));
                put(section, spots[p.id]);
                return section;
            });
            el.hidden = list.length === 0;
            const isSame =
                sections.length === panels.children.length &&
                sections.every((s, i) => s === panels.children[i]);
            // Moving a node drops its focus, so leave them be when nothing changed.
            if (!isSame) panels.replaceChildren(...sections);
        },
    };
}
