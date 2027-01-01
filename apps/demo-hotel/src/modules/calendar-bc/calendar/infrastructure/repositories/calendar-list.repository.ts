/** /calendars */
import type { ApiClient, IServiceDeps } from '@dekui/desktop-shell';

import { isCalendarInfo, type ICalendarInfo } from '../../domain/models/calendar-info.model.ts';
import type { ICalendarVisibilityDTO } from '../dto/calendar-visibility.dto.ts';

export class CalendarListRepository {
    readonly #api: ApiClient;

    constructor({ api }: IServiceDeps) {
        this.#api = api;
    }

    findAll(): Promise<ICalendarInfo[]> {
        return this.#api.findAll('/calendars', isCalendarInfo);
    }

    setVisible(id: string, is_visible: boolean): Promise<ICalendarInfo> {
        const path = `/calendars/${encodeURIComponent(id)}`;
        const dto: ICalendarVisibilityDTO = { is_visible };
        return this.#api.update(path, isCalendarInfo, dto);
    }
}
