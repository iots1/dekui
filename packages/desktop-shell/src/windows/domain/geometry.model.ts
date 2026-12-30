/** Where windows sit. Pure numbers in pixels. */
export interface Point {
    x: number;
    y: number;
}

/** Of the screen, where a function calls it `area`. */
export interface Size {
    width: number;
    height: number;
}

export type Bounds = Point & Size;

export type Side = 'left' | 'right';

/** The part of a DOMRect that a flight needs. */
export interface ScreenRect extends Size {
    left: number;
    top: number;
}

/** A type and not an interface: only then does it pass for a Keyframe. */
export type FlightFrame = { transform: string; clipPath: string; opacity: number };

/** An open window, as the dock lists it. */
export interface WindowEntry {
    id: string;
    title: string;
    space: number;
    /** Its number on the current workspace, -1 when it is on another one. */
    index: number;
    isActive: boolean;
    isMinimized: boolean;
    isDirty: boolean;
}

export const SPACE_COUNT = 4;
const MIN = { width: 360, height: 260 };
const GRIP = 120; // how much of a title bar must stay reachable
const EDGE = 12;
const STEP = 28;

const clamp = (value: number, low: number, high: number): number =>
    Math.min(Math.max(value, low), Math.max(low, high));

/** New windows step down and right, so the one underneath stays visible. */
export function cascade(index: number, area: Size): Bounds {
    const width = Math.max(MIN.width, Math.min(area.width * 0.82, 1180));
    const height = Math.max(MIN.height, area.height * 0.9);
    const offset = (index % 6) * STEP;
    return clampBounds(
        {
            x: Math.max(0, (area.width - width) / 2 - STEP * 3) + offset,
            y: Math.max(0, (area.height - height) / 4) + offset,
            width,
            height,
        },
        area,
    );
}

export function clampBounds({ x, y, width, height }: Bounds, area: Size): Bounds {
    const w = clamp(width, MIN.width, area.width);
    const h = clamp(height, MIN.height, area.height);
    return {
        x: Math.round(clamp(x, GRIP - w, area.width - GRIP)),
        y: Math.round(clamp(y, 0, area.height - GRIP / 3)),
        width: Math.round(w),
        height: Math.round(h),
    };
}

export type Adjustment = 'move' | 'resize';

/** One press of an arrow while a window is moved or resized from the keyboard. */
export function adjusted(bounds: Bounds, kind: Adjustment, { x, y }: Point, area: Size): Bounds {
    const next =
        kind === 'move'
            ? { ...bounds, x: bounds.x + x, y: bounds.y + y }
            : { ...bounds, width: bounds.width + x, height: bounds.height + y };
    return clampBounds(next, area);
}

export function halfOf(side: Side, area: Size): Bounds {
    const width = Math.round(area.width / 2);
    return { x: side === 'left' ? 0 : area.width - width, y: 0, width, height: area.height };
}

/** What dragging to an edge asks for; null when `x`, `y` is not at one. */
export function snapZone({ x, y }: Point, area: Size): Side | 'max' | null {
    if (y <= EDGE / 2) return 'max';
    if (x <= EDGE) return 'left';
    if (x >= area.width - EDGE) return 'right';
    return null;
}

/**
 * Keyframes from a window's rect (`from`) to its entry in the dock (`to`), in screen pixels.
 * The lower edge is drawn to the slot first and the rest follows it down, like macOS. Played
 * backwards it brings the window out again.
 */
export function flightFrames(from: ScreenRect, to: ScreenRect): FlightFrame[] {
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
