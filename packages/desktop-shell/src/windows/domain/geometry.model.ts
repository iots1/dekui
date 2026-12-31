/** Where windows sit. Pure numbers in pixels. */
import {
    CASCADE_STEP_PX,
    MIN_WINDOW_SIZE,
    SNAP_EDGE_PX,
    TITLE_GRIP_PX,
} from './constants/geometry.constants.ts';
import type { IPoint } from './interfaces/point.interface.ts';
import type { IScreenRect } from './interfaces/screen-rect.interface.ts';
import type { ISize } from './interfaces/size.interface.ts';
import type { Adjustment } from './types/adjustment.type.ts';
import type { Bounds } from './types/bounds.type.ts';
import type { FlightFrame } from './types/flight-frame.type.ts';
import type { Side } from './types/side.type.ts';

const clamp = (value: number, low: number, high: number): number =>
    Math.min(Math.max(value, low), Math.max(low, high));

/** New windows step down and right, so the one underneath stays visible. */
export function cascade(index: number, area: ISize): Bounds {
    const width = Math.max(MIN_WINDOW_SIZE.width, Math.min(area.width * 0.82, 1180));
    const height = Math.max(MIN_WINDOW_SIZE.height, area.height * 0.9);
    const offset = (index % 6) * CASCADE_STEP_PX;
    return clampBounds(
        {
            x: Math.max(0, (area.width - width) / 2 - CASCADE_STEP_PX * 3) + offset,
            y: Math.max(0, (area.height - height) / 4) + offset,
            width,
            height,
        },
        area,
    );
}

export function clampBounds({ x, y, width, height }: Bounds, area: ISize): Bounds {
    const w = clamp(width, MIN_WINDOW_SIZE.width, area.width);
    const h = clamp(height, MIN_WINDOW_SIZE.height, area.height);
    return {
        x: Math.round(clamp(x, TITLE_GRIP_PX - w, area.width - TITLE_GRIP_PX)),
        y: Math.round(clamp(y, 0, area.height - TITLE_GRIP_PX / 3)),
        width: Math.round(w),
        height: Math.round(h),
    };
}

/** One press of an arrow while a window is moved or resized from the keyboard. */
export function adjusted(bounds: Bounds, kind: Adjustment, { x, y }: IPoint, area: ISize): Bounds {
    const next =
        kind === 'move'
            ? { ...bounds, x: bounds.x + x, y: bounds.y + y }
            : { ...bounds, width: bounds.width + x, height: bounds.height + y };
    return clampBounds(next, area);
}

export function halfOf(side: Side, area: ISize): Bounds {
    const width = Math.round(area.width / 2);
    return { x: side === 'left' ? 0 : area.width - width, y: 0, width, height: area.height };
}

/** What dragging to an edge asks for; null when `x`, `y` is not at one. */
export function snapZone({ x, y }: IPoint, area: ISize): Side | 'max' | null {
    if (y <= SNAP_EDGE_PX / 2) return 'max';
    if (x <= SNAP_EDGE_PX) return 'left';
    if (x >= area.width - SNAP_EDGE_PX) return 'right';
    return null;
}

/**
 * Keyframes from a window's rect (`from`) to its entry in the dock (`to`), in screen pixels.
 * The lower edge is drawn to the slot first and the rest follows it down, as if poured
 * into the entry. Played backwards it brings the window out again.
 */
export function flightFrames(from: IScreenRect, to: IScreenRect): FlightFrame[] {
    const within = (x: number): number =>
        Math.round(clamp(((x - from.left) / from.width) * 100, 0, 100));
    const sheet = (left: number, right: number): string =>
        `polygon(0% 0%, 100% 0%, ${right}% 100%, ${left}% 100%)`;
    const dx = Math.round(to.left - from.left);
    const dy = Math.round(to.top - from.top);
    return [
        { transform: 'translate(0px, 0px) scale(1, 1)', clipPath: sheet(0, 100), opacity: 1 },
        {
            transform: `translate(0px, ${Math.round(dy / 4)}px) scale(1, 0.8)`,
            clipPath: sheet(within(to.left), within(to.left + to.width)),
            opacity: 0.9,
        },
        {
            transform: `translate(${dx}px, ${dy}px) scale(${to.width / from.width}, ${to.height / from.height})`,
            clipPath: sheet(0, 100),
            opacity: 0.2,
        },
    ];
}
