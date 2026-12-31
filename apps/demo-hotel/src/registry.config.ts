/**
 * The modules of this application. `pnpm gen page` adds to the list.
 * A facade stands after the modules whose services it takes: they are built in this order.
 */
import type { IAppModule } from '@dekui/desktop-shell';

import contracts from './modules/appointment-bc/contracts/contracts.module.ts';
import reservations from './modules/appointment-bc/reservations/reservations.module.ts';
import session from './modules/auth-bc/session/session.module.ts';
import calendar from './modules/calendar-bc/calendar/calendar.module.ts';
import guests from './modules/guest-bc/guests/guests.module.ts';
import rooms from './modules/property-bc/rooms/rooms.module.ts';
import calendarViews from './operations/calendar-views/calendar-views.module.ts';
import guestStays from './operations/guest-stays/guest-stays.module.ts';
import roomDesk from './operations/room-desk/room-desk.module.ts';

export const modules: IAppModule[] = [
    guests,
    rooms,
    reservations,
    contracts,
    calendar,
    guestStays,
    roomDesk,
    calendarViews,
    session,
];
