/** /events */
import type { ApiClient, ServiceDeps } from '@dekui/desktop-shell';

import type { CalendarEvent, EventDraft } from '../domain/event.model.ts';
import type { Changes } from '../domain/series.usecase.ts';

const pathOf = (id: string): string => `/events/${encodeURIComponent(id)}`;

export class EventService {
    readonly #api: ApiClient;

    constructor({ api }: ServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<CalendarEvent[]> {
        return this.#api.findAll<CalendarEvent>('/events');
    }

    create(draft: EventDraft): Promise<CalendarEvent> {
        return this.#api.create<CalendarEvent>('/events', draft);
    }

    /**
     * One after another. What is new comes first, so that a failure part of the way leaves an
     * event twice rather than not at all.
     */
    async apply({ create, update, remove }: Changes): Promise<void> {
        for (const draft of create) await this.create(draft);
        for (const { id, draft } of update) await this.#api.update(pathOf(id), draft);
        for (const id of remove) await this.#api.remove(pathOf(id));
    }
}
