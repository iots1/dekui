import type { CalendarViewName } from '@dekui/desktop-shell';

import type { IPageLink } from '../../../../shared/domain/interfaces/page-link.interface.ts';

/** The way from the room calendar to the other views. This module does not know whose they are. */
export interface ICalendarViews {
    linkTo: (view: CalendarViewName) => IPageLink;
}
