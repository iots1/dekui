/** Leads from the room calendar to the other views: appointment-bc with calendar-bc. */
import type { IAppModule } from '@dekui/desktop-shell';

import type { IReservationsNeeds } from '../../modules/appointment-bc/reservations/interfaces/reservations-needs.interface.ts';
import { CalendarViewsOperationsService } from './infrastructure/calendar-views-operations.service.ts';

const calendarViews: IAppModule = {
    id: 'calendar-views',
    services: (): IReservationsNeeds => ({ calendarViews: new CalendarViewsOperationsService() }),
};

export default calendarViews;
