/** The tables of this context in the pretend backend, and what each one accepts. */
import { todayIso } from '@dekui/desktop-shell';
import { seedFrom, type IMockResource } from '@dekui/desktop-shell/mock';

import { EVENT_ACTIONS } from '../calendar/domain/constants/actions.constants.ts';
import { CALENDAR_PERMISSIONS } from '../calendar/domain/constants/permissions.constants.ts';
import {
    calendarUpdateNeedOf,
    eventCreateNeedOf,
    eventDeleteNeedOf,
    eventUpdateNeedOf,
} from './access.util.ts';
import type { ISeedEvent } from './interfaces/seed-event.interface.ts';
import { onCalendar } from './seed.util.ts';
import { changeSeries, removeFromSeries } from './series-actions.util.ts';

const events = seedFrom('data/events.json');

export const mockResources: IMockResource[] = [
    {
        type: 'calendars',
        columns: ['code', 'name_th', 'name_en', 'color', 'is_visible'],
        required: ['code', 'name_th', 'color'],
        unique: ['code'],
        seed: seedFrom('data/calendars.json'),
        permissions: { read: CALENDAR_PERMISSIONS.main, update: calendarUpdateNeedOf },
    },
    {
        type: 'events',
        columns: [
            'calendar_id',
            'title_th',
            'title_en',
            'description',
            'location',
            'room_id',
            'is_all_day',
            'starts_at',
            'ends_at',
            'recurrence_rule',
            'recurring_event_id',
            'original_starts_at',
            'status',
            'attendees',
            'reminder_minutes',
        ],
        required: ['calendar_id', 'title_th', 'starts_at', 'ends_at', 'status'],
        seed: async () => onCalendar((await events()) as ISeedEvent[], todayIso()),
        permissions: {
            read: CALENDAR_PERMISSIONS.main,
            create: eventCreateNeedOf,
            update: eventUpdateNeedOf,
            delete: eventDeleteNeedOf,
        },
        // What a series takes depends on the rows: each write is asked as a request of its own.
        actions: {
            [EVENT_ACTIONS.change]: {
                permission: [CALENDAR_PERMISSIONS.update, CALENDAR_PERMISSIONS.answer],
                shouldPermitEachWrite: true,
                run: changeSeries,
            },
            [EVENT_ACTIONS.remove]: {
                permission: CALENDAR_PERMISSIONS.delete,
                shouldPermitEachWrite: true,
                run: removeFromSeries,
            },
        },
    },
];
