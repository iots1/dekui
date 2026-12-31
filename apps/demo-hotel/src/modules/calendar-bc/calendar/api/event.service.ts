/** /events */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

import { isCalendarEvent } from '../domain/event.model.ts';
import type { ICalendarEvent } from '../domain/interfaces/calendar-event.interface.ts';
import type { IChanges } from '../domain/interfaces/changes.interface.ts';
import type { IEventDraft } from '../domain/interfaces/event-draft.interface.ts';
import { EVENTS_PATH } from './constants/events-path.constants.ts';

const pathOf = (id: string): string => `${EVENTS_PATH}/${encodeURIComponent(id)}`;

export class EventService {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<ICalendarEvent[]> {
        return this.#api.findAll(EVENTS_PATH, isCalendarEvent);
    }

    create(draft: IEventDraft): Promise<ICalendarEvent> {
        return this.#api.create(EVENTS_PATH, isCalendarEvent, draft);
    }

    /**
     * One after another. What is new comes first, so that a failure part of the way leaves an
     * event twice rather than not at all.
     */
    async apply({ create, update, remove }: IChanges): Promise<void> {
        for (const draft of create) await this.create(draft);
        for (const { id, draft } of update)
            await this.#api.update(pathOf(id), isCalendarEvent, draft);
        for (const id of remove) await this.#api.remove(pathOf(id));
    }
}
