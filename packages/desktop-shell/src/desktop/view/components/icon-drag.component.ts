/** A press that moves less than this is a click, not a drag. */
import { prefersReducedMotion } from '../../../utils/motion.util.ts';
import { DRAG_SLACK } from '../drag.util.ts';
import type { IOffset } from '../interfaces/offset.interface.ts';
import type { IPointerDrag } from '../interfaces/pointer-drag.interface.ts';

const GLIDE_MS = 160;

const translate = ({ x, y }: IOffset): string => `translate(${x}px, ${y}px)`;

/** Slides an element from one offset to another; at once where motion is turned down. */
export function glide(
    element: HTMLElement,
    from: IOffset,
    to: IOffset = { x: 0, y: 0 },
): Animation {
    const isCalm = prefersReducedMotion();
    return element.animate([{ transform: translate(from) }, { transform: translate(to) }], {
        duration: isCalm ? 0 : GLIDE_MS,
        easing: 'ease-out',
        fill: 'forwards',
    });
}

/**
 * Drags by pointer events rather than the browser's drag and drop, so that the picture follows
 * exactly and glides into place. Returns how to call the drag off.
 */
export function dragByPointer(
    press: PointerEvent,
    { source, picture, over, drop, end }: IPointerDrag,
): () => void {
    const start = source.getBoundingClientRect();
    const middle = { x: start.left + start.width / 2, y: start.top + start.height / 2 };
    let moved: IOffset = { x: 0, y: 0 };
    let floating: HTMLElement | null = null;

    const listen = new AbortController();
    const finish = (isDropped: boolean): void => {
        listen.abort();
        if (floating === null) return;
        const ghost = floating;
        const landed = isDropped ? drop(middle.x + moved.x, middle.y + moved.y) : source;
        end();
        if (landed === null) {
            ghost.remove();
            return;
        }
        const box = landed.getBoundingClientRect();
        landed.classList.add('is-arriving');
        const flight = glide(ghost, moved, { x: box.left - start.left, y: box.top - start.top });
        void flight.finished.finally(() => {
            ghost.remove();
            landed.classList.remove('is-arriving', 'is-lifted');
        });
    };

    const move = (event: PointerEvent): void => {
        moved = { x: event.clientX - press.clientX, y: event.clientY - press.clientY };
        if (floating === null) {
            if (Math.hypot(moved.x, moved.y) < DRAG_SLACK) return;
            floating = picture();
            Object.assign(floating.style, {
                left: `${start.left}px`,
                top: `${start.top}px`,
                width: `${start.width}px`,
                height: `${start.height}px`,
            });
            document.body.append(floating);
            source.classList.add('is-lifted');
        }
        floating.style.transform = translate(moved);
        over(middle.x + moved.x, middle.y + moved.y);
    };

    source.setPointerCapture(press.pointerId);
    const { signal } = listen;
    source.addEventListener('pointermove', move, { signal });
    source.addEventListener(
        'pointerup',
        (): void => {
            finish(true);
        },
        { signal },
    );
    source.addEventListener(
        'pointercancel',
        (): void => {
            finish(false);
        },
        { signal },
    );
    // The icons were drawn again under the pointer: there is nothing left to drop.
    source.addEventListener(
        'lostpointercapture',
        (): void => {
            finish(false);
        },
        { signal },
    );
    return (): void => {
        finish(false);
    };
}
