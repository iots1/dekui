import type { IEventData } from './event-data.interface.ts';

export interface IEventActionsDeps {
    /** What the page has read, or null while it has nothing. */
    data: () => IEventData | null;
    /** Draws again from what the page has. */
    redraw: () => void;
    reload: () => Promise<void>;
}
