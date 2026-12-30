/** /calendars */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

import type { ICalendarInfo } from '../domain/interfaces/calendar-info.interface.ts';

export class CalendarListService {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<ICalendarInfo[]> {
        return this.#api.findAll<ICalendarInfo>('/calendars');
    }

    setVisible(id: string, is_visible: boolean): Promise<ICalendarInfo> {
        const path = `/calendars/${encodeURIComponent(id)}`;
        return this.#api.update<ICalendarInfo>(path, { is_visible });
    }
}
