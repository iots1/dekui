/** The pretend backend of this application: the tables of every context, each in its own mock/. */
import type { IMockResource } from '@dekui/desktop-shell';

import { mockResources as appointmentBc } from '../src/modules/appointment-bc/mock/index.ts';
import { mockResources as authBc } from '../src/modules/auth-bc/mock/index.ts';
import { mockResources as calendarBc } from '../src/modules/calendar-bc/mock/index.ts';
import { mockResources as guestBc } from '../src/modules/guest-bc/mock/index.ts';
import { mockResources as propertyBc } from '../src/modules/property-bc/mock/index.ts';

export const mockResources: IMockResource[] = [
    ...guestBc,
    ...propertyBc,
    ...appointmentBc,
    ...calendarBc,
    ...authBc,
];
