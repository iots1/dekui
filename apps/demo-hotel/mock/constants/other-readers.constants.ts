import { CONTRACTS_PERMISSIONS } from '../../src/modules/appointment-bc/contracts/domain/constants/permissions.constants.ts';
import { RESERVATIONS_PERMISSIONS } from '../../src/modules/appointment-bc/reservations/domain/constants/permissions.constants.ts';
import { CALENDAR_PERMISSIONS } from '../../src/modules/calendar-bc/calendar/domain/constants/permissions.constants.ts';
import { ROOMS_PERMISSIONS } from '../../src/modules/property-bc/rooms/domain/constants/permissions.constants.ts';

/**
 * The pages of other contexts that show a table, and so may read it. A context cannot name them
 * itself: they know it, and it does not know them.
 */
export const OTHER_CONTEXT_READERS: ReadonlyMap<string, readonly string[]> = new Map([
    [
        'guests',
        [
            // These show who is staying by name. The table withholds the rest from who may not open
            // the page of the guests.
            ROOMS_PERMISSIONS.plan,
            CALENDAR_PERMISSIONS.main,
            RESERVATIONS_PERMISSIONS.calendar,
            RESERVATIONS_PERMISSIONS.list,
            CONTRACTS_PERMISSIONS.list,
            CONTRACTS_PERMISSIONS.document,
        ],
    ],
    [
        'rooms',
        [
            CALENDAR_PERMISSIONS.main,
            RESERVATIONS_PERMISSIONS.calendar,
            RESERVATIONS_PERMISSIONS.list,
            CONTRACTS_PERMISSIONS.list,
            CONTRACTS_PERMISSIONS.document,
        ],
    ],
    ['reservations', [ROOMS_PERMISSIONS.plan, CALENDAR_PERMISSIONS.main]],
]);
