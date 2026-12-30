import { h } from '../../core/dom.util.ts';
import type { Point } from '../domain/geometry.model.ts';

const STEP = 40;
const FINE_STEP = 8;
const ARROWS: Record<string, Point> = {
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
};

interface AdjustBarCallbacks {
    step: (by: Point) => void;
    /** Called once, when the keys are given back. */
    done: (isKept: boolean) => void;
}

/**
 * Says what the arrows do and holds the keyboard until Enter or Escape. Losing the focus, such
 * as by a click, keeps what was done.
 */
export function openAdjustBar(label: string, on: AdjustBarCallbacks): void {
    const previous = document.activeElement;
    let isOpen = true;

    function finish(isKept: boolean): void {
        if (!isOpen) return;
        isOpen = false;
        el.remove();
        if (previous instanceof HTMLElement) previous.focus();
        on.done(isKept);
    }

    const el: HTMLDivElement = h(
        'div',
        {
            class: 'adjust-bar',
            role: 'application',
            tabindex: -1,
            'aria-label': label,
            onblur: () => finish(true),
            onkeydown: (event) => {
                if (event.ctrlKey || event.metaKey) return;
                event.preventDefault();
                if (event.key === 'Enter') finish(true);
                else if (event.key === 'Escape') finish(false);
                else {
                    const arrow = ARROWS[event.key];
                    if (arrow === undefined) return;
                    const size = event.shiftKey ? FINE_STEP : STEP;
                    on.step({ x: arrow.x * size, y: arrow.y * size });
                }
            },
        },
        h('strong', {}, label),
        h('span', {}, 'Arrows, Shift for small steps · Enter keeps · Esc cancels'),
    );
    document.body.append(el);
    el.focus();
}
