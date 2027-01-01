import type { EventStatus } from '../types/event-status.type.ts';

/** Every stored status of an event. */
export const EVENT_STATUSES: Readonly<Record<EventStatus, true>> = {
    CONFIRMED: true,
    CANCELLED: true,
};
