import type { ISpot } from './interfaces/spot.interface.ts';
import type { Spots } from './types/spots.type.ts';

const spot = ({ x, y }: ISpot): ISpot => ({
    x: Math.max(0, Math.round(x)),
    y: Math.max(0, Math.round(y)),
});

export const placePanel = (spots: Spots, id: string, point: ISpot): Spots => ({
    ...spots,
    [id]: spot(point),
});

export const dockPanel = (spots: Spots, id: string): Spots =>
    Object.fromEntries(Object.entries(spots).filter(([key]) => key !== id));

const isSpot = (value: unknown): value is ISpot =>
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
