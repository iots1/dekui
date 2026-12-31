import type { IEventDraft } from '../interfaces/event-draft.interface.ts';

/** Every stored status of an event. */
export const EVENT_STATUSES: Readonly<Record<IEventDraft['status'], true>> = {
    CONFIRMED: true,
    CANCELLED: true,
};
