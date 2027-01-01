import type { ICalendarInfo } from '../../domain/models/calendar-info.model.ts';

export interface ICalendarVisibilityDto extends Pick<ICalendarInfo, 'is_visible'> {}
