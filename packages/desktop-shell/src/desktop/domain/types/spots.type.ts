import type { ISpot } from '../interfaces/spot.interface.ts';

/**
 * Where the user has put their panels, by panel id.
 * A panel with no entry stays in the column down the right side.
 */
export type Spots = Record<string, ISpot>;
