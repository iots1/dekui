import { h } from '../../core/dom.util.ts';
import { t } from '../../i18n/shell.text.ts';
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
    step: (by: Point, isShift: boolean) => void;
    /** Called once, when the keys are given back. */
    done: (isKept: boolean) => void;
}

interface AdjustBarOptions {
    /** What the keys do, when it is not what they do to a window. */
    hint?: string;
    /** Whether losing the focus, such as by a click, keeps what was done. */
    keepsOnBlur?: boolean;
}

/** Says what the arrows do and holds the keyboard until Enter or Escape. */
export function openAdjustBar(
    label: string,
    on: AdjustBarCallbacks,
    {
        hint = t('Arrows, Shift for small steps · Enter keeps · Esc cancels'),
        keepsOnBlur = true,
    }: AdjustBarOptions = {},
): void {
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
            onblur: () => finish(keepsOnBlur),
            onkeydown: (event) => {
                if (event.ctrlKey || event.metaKey) return;
                event.preventDefault();
                if (event.key === 'Enter') finish(true);
                else if (event.key === 'Escape') finish(false);
                else {
                    const arrow = ARROWS[event.key];
                    if (arrow === undefined) return;
                    const size = event.shiftKey ? FINE_STEP : STEP;
                    on.step({ x: arrow.x * size, y: arrow.y * size }, event.shiftKey);
                }
            },
        },
        h('strong', {}, label),
        h('span', {}, hint),
    );
    document.body.append(el);
    el.focus();
}
