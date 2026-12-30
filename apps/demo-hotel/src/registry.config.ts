/** The modules of this application. `pnpm gen page` adds to the list. */
import type { AppModule } from '@dekui/desktop-shell';

import calendar from './modules/calendar/calendar.module.ts';
import contracts from './modules/contracts/contracts.module.ts';
import guests from './modules/guests/guests.module.ts';
import reservations from './modules/reservations/reservations.module.ts';
import rooms from './modules/rooms/rooms.module.ts';

export const modules: AppModule[] = [guests, rooms, reservations, contracts, calendar];
