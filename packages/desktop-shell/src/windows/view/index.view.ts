import { h } from '../../core/dom.util.ts';
import { t } from '../../i18n/shell.text.ts';
import { prefersReducedMotion } from '../../utils/motion.util.ts';
import { NUMBERED_WINDOWS } from '../domain/constants/window-number.constants.ts';
import { flightFrames } from '../domain/geometry.model.ts';
import type { IPoint } from '../domain/interfaces/point.interface.ts';
import { trapTab } from './focus-trap.util.ts';
import type { IWindowCallbacks } from './interfaces/window-callbacks.interface.ts';
import type { IWindowView } from './interfaces/window-view.interface.ts';

const keepFocus = (event: Event): void => event.preventDefault();

const isOnButton = ({ target }: Event): boolean =>
    target instanceof Element && target.closest('button') !== null;

/** "320ms" or "0.32s", as the theme writes it. */
function milliseconds(el: Element, name: string): number {
    const text = getComputedStyle(el).getPropertyValue(name).trim();
    const amount = Number.parseFloat(text);
    if (Number.isNaN(amount)) return 0;
    return text.endsWith('ms') ? amount : amount * 1000;
}

/**
 * One window: title bar with close / minimise / maximise, and a body that holds a page.
 * The bar drags it, double-click maximises, the lower right corner resizes.
 */
export function createWindowView(on: IWindowCallbacks): IWindowView {
    const number = h('kbd', {});
    const title = h('span', { class: 'window__name' });
    const dirty = h('span', { class: 'window__dirty', title: t('Unsaved') }, '●');
    const control = (name: string, label: string, run: () => void): HTMLButtonElement =>
        h('button', {
            type: 'button',
            class: `window__control window__control--${name}`,
            tabindex: -1,
            title: label,
            'aria-label': label,
            onmousedown: keepFocus,
            onclick: run,
        });

    let drag: { x: number; y: number; from: IPoint | null } | null = null;
    let flight: Animation | null = null;
    let shouldHide = false;
    let depth = 0;
    const bar = h(
        'header',
        {
            class: 'window__bar',
            onmousedown: keepFocus,
            ondblclick: (event) => {
                if (!isOnButton(event)) on.maximize();
            },
            // The bar never takes the caret, so picking the window has to hand it over.
            onpointerdown: (event) => {
                event.stopPropagation();
                on.focus(false);
                if (event.button !== 0 || isOnButton(event)) return;
                drag = { x: event.clientX, y: event.clientY, from: null };
                bar.setPointerCapture(event.pointerId);
            },
            onpointermove: (event) => {
                if (drag === null) return;
                const dx = event.clientX - drag.x;
                const dy = event.clientY - drag.y;
                const pointer = { x: event.clientX, y: event.clientY };
                if (drag.from === null) {
                    if (Math.abs(dx) + Math.abs(dy) <= 3) return;
                    drag.from = on.dragStart(pointer);
                }
                on.drag({ x: drag.from.x + dx, y: drag.from.y + dy }, pointer);
            },
            onpointerup: (event) => {
                if (drag === null) return;
                const hasMoved = drag.from !== null;
                drag = null;
                if (hasMoved) on.drop({ x: event.clientX, y: event.clientY });
            },
            onpointercancel: () => {
                drag = null;
            },
        },
        h(
            'div',
            { class: 'window__controls' },
            control('close', t('Close the window'), () => on.close()),
            control('minimize', t('Minimise to the Dock'), () => on.minimize()),
            control('maximize', t('Maximise or restore'), () => on.maximize()),
        ),
        h('div', { class: 'window__title' }, number, title, dirty),
    );
    const holder = h('div', { class: 'page' });
    const body = h('div', { class: 'window__body' }, holder);
    const el = h(
        'section',
        {
            class: 'window',
            tabindex: -1,
            onpointerdown: () => on.focus(true),
            onfocusin: (event) => {
                // The window itself is no place to come back to.
                if (event.target instanceof HTMLElement && event.target !== el) {
                    on.focusMoved(event.target);
                }
                on.focus(true);
            },
            // A click on blank space must not leave the keyboard with nobody.
            onclick: () => on.clicked(),
            onkeydown: (event) => trapTab(event, el),
        },
        bar,
        body,
    );

    // The browser's own resize handle changes the size without telling anyone.
    new ResizeObserver(() => {
        if (el.offsetWidth > 0) on.resized({ width: el.offsetWidth, height: el.offsetHeight });
    }).observe(el);

    return {
        el,
        mount: (pageEl) => holder.replaceChildren(pageEl),
        holdFocus(): void {
            if (!el.contains(document.activeElement)) el.focus();
        },
        setTitle(text, { isDirty, index }): void {
            title.textContent = text;
            el.setAttribute('aria-label', text);
            dirty.hidden = !isDirty;
            number.hidden = index === null || index >= NUMBERED_WINDOWS;
            number.textContent = index === null ? '' : String(index + 1);
        },
        place({ bounds, isMaximized, isHidden, isActive, depth: next }): void {
            shouldHide = isHidden;
            depth = next;
            // A window in flight stays on screen, and on top, until it lands.
            if (flight === null) {
                el.hidden = isHidden;
                el.style.zIndex = String(depth);
            }
            el.classList.toggle('window--active', isActive);
            el.classList.toggle('window--maximized', isMaximized);
            const pixels = (value: number): string => (isMaximized ? '' : `${value}px`);
            el.style.left = pixels(bounds.x);
            el.style.top = pixels(bounds.y);
            el.style.width = pixels(bounds.width);
            el.style.height = pixels(bounds.height);
        },
        fly(slot, { isLeaving }): Promise<void> {
            flight?.cancel();
            const duration = milliseconds(el, '--motion-window');
            const isCalm = prefersReducedMotion();
            if (slot === null || duration === 0 || isCalm) return Promise.resolve();
            el.hidden = false;
            el.style.zIndex = '2147483647';
            const frames = flightFrames(el.getBoundingClientRect(), slot);
            const current = el.animate(isLeaving ? frames : frames.toReversed(), {
                duration,
                easing: 'ease-in-out',
            });
            flight = current;
            el.style.transformOrigin = '0 0';
            const land = (): void => {
                if (flight !== current) return;
                flight = null;
                el.style.transformOrigin = '';
                el.style.zIndex = String(depth);
                el.hidden = shouldHide;
            };
            return current.finished.then(land, land);
        },
    };
}
