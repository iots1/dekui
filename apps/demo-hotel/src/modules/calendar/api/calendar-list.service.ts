/** /calendars */
import type { ApiClient, ServiceDeps } from '@dekui/desktop-shell';

import type { CalendarInfo } from '../domain/event.model.ts';

export class CalendarListService {
    readonly #api: ApiClient;

    constructor({ api }: ServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<CalendarInfo[]> {
        return this.#api.findAll<CalendarInfo>('/calendars');
    }

    setVisible(id: string, is_visible: boolean): Promise<CalendarInfo> {
        const path = `/calendars/${encodeURIComponent(id)}`;
        return this.#api.update<CalendarInfo>(path, { is_visible });
    }
}
