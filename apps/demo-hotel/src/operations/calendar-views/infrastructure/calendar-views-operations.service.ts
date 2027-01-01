/** The way from the room calendar to the other views: appointment-bc does not know calendar-bc. */
import type { CalendarViewName } from '@dekui/desktop-shell';

import type { ICalendarViews } from '../../../modules/appointment-bc/reservations/interfaces/calendar-views.interface.ts';
import { CALENDAR_PERMISSIONS } from '../../../modules/calendar-bc/calendar/domain/constants/permissions.constants.ts';
import { CALENDAR_ROUTES } from '../../../modules/calendar-bc/calendar/domain/constants/routes.constants.ts';
import type { IPageLink } from '../../../shared/domain/interfaces/page-link.interface.ts';

export class CalendarViewsOperationsService implements ICalendarViews {
    readonly pagePermission: string = CALENDAR_PERMISSIONS.main;

    linkTo(view: CalendarViewName): IPageLink {
        return { route: CALENDAR_ROUTES.main, params: { view } };
    }
}
