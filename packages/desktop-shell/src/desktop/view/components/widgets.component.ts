import { h } from '../../../core/dom.util.ts';
import { LOCALE_TAGS } from '../../../i18n/constants/locale.constants.ts';
import { locale } from '../../../i18n/i18n.util.ts';
import { t } from '../../../i18n/shell.text.ts';
import { renderResult } from '../../../palette/command-palette.component.ts';
import { glyph } from '../../../widgets/glyph.component.ts';
import type { ISpot } from '../../domain/interfaces/spot.interface.ts';
import { directionOf } from '../../domain/layout.model.ts';
import { DRAG_SLACK } from '../constants/drag.constants.ts';
import { PANEL_STEP_PX } from '../constants/panel.constants.ts';
import { dragShortcut } from '../drag.util.ts';
import type { IDrawnPanel } from '../interfaces/drawn-panel.interface.ts';
import type { IFoundRecord } from '../interfaces/found-record.interface.ts';
import type { IPanelStat } from '../interfaces/panel-stat.interface.ts';
import type { IWidgetsOptions } from '../interfaces/widgets-options.interface.ts';
import type { IWidgets } from '../interfaces/widgets.interface.ts';
import { isMenuKey, menuPoint } from '../menu-key.util.ts';
import type { PanelData } from '../types/panel-data.type.ts';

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
}: IWidgetsOptions): IWidgets {
    const panels = h('div', { class: 'desktop__panels' });
    const el = h('aside', { class: 'desktop__widgets', 'aria-label': t('Today') }, panels);
    const made = new Map<string, IDrawnPanel>(); // by panel id; kept, so focus and a drag survive a refresh

    const stat = ({ label, value }: IPanelStat): HTMLElement =>
        h('div', {}, h('dt', {}, label), h('dd', {}, value.toLocaleString(LOCALE_TAGS[locale])));

    const row = ({ shortcut, ...item }: IFoundRecord): HTMLElement =>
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
    function moved(section: HTMLElement, dx: number, dy: number): ISpot {
        const desk = bounds();
        const box = section.getBoundingClientRect();
        const within = (value: number, size: number, room: number): number =>
            Math.max(0, Math.min(value, room - size));
        return {
            x: within(box.left - desk.left + dx, box.width, desk.width),
            y: within(box.top - desk.top + dy, box.height, desk.height),
        };
    }

    function put(section: HTMLElement, spot: ISpot | undefined): void {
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
        let spot: ISpot | null = null;
        const move = (pointer: PointerEvent): void => {
            if (
                spot === null &&
                Math.hypot(pointer.clientX - start.x, pointer.clientY - start.y) < DRAG_SLACK
            )
                return;
            const now = section.getBoundingClientRect();
            spot = moved(
                section,
                pointer.clientX - grab.x - now.left,
                pointer.clientY - grab.y - now.top,
            );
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

    function panel({ id, title }: PanelData): IDrawnPanel {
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
                        onPlace(id, moved(section, dx * PANEL_STEP_PX, dy * PANEL_STEP_PX));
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
            const sections = list.map((data) => {
                const drawn = made.get(data.id) ?? panel(data);
                made.set(data.id, drawn);
                const { section, body } = drawn;
                body.replaceChildren(content(data));
                put(section, spots[data.id]);
                return section;
            });
            el.hidden = list.length === 0;
            const isSame =
                sections.length === panels.children.length &&
                sections.every((section, i) => section === panels.children[i]);
            // Moving a node drops its focus, so leave them be when nothing changed.
            if (!isSame) panels.replaceChildren(...sections);
        },
    };
}
