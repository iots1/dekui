import type { ICalendarInfo } from '../../domain/models/calendar-info.model.ts';

export interface ICalendarVisibilityDTO extends Pick<ICalendarInfo, 'is_visible'> {}
