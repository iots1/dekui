/** Pixels from the desktop's corner. */
export interface Spot {
    x: number;
    y: number;
}

/**
 * Where the user has put their panels, by panel id.
 * A panel with no entry stays in the column down the right side.
 */
export type Spots = Record<string, Spot>;

const spot = ({ x, y }: Spot): Spot => ({
    x: Math.max(0, Math.round(x)),
    y: Math.max(0, Math.round(y)),
});

export const placePanel = (spots: Spots, id: string, point: Spot): Spots => ({
    ...spots,
    [id]: spot(point),
});

export const dockPanel = (spots: Spots, id: string): Spots =>
    Object.fromEntries(Object.entries(spots).filter(([key]) => key !== id));

const isSpot = (value: unknown): value is Spot =>
    typeof value === 'object' &&
    value !== null &&
    'x' in value &&
    'y' in value &&
    Number.isFinite(value.x) &&
    Number.isFinite(value.y);

/** Saved spots, without anything broken. */
export const panelSpots = (saved: Record<string, unknown> = {}): Spots =>
    Object.fromEntries(
        Object.entries(saved).flatMap(([id, value]) => (isSpot(value) ? [[id, spot(value)]] : [])),
    );
