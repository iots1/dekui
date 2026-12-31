/** The tables of this context in the pretend backend, and what each one accepts. */
import { seedFrom, todayIso, type IMockResource } from '@dekui/desktop-shell';

import type { ISeedEvent } from './interfaces/seed-event.interface.ts';
import { onCalendar } from './seed.util.ts';

const events = seedFrom('data/events.json');

export const mockResources: IMockResource[] = [
    {
        type: 'calendars',
        columns: ['code', 'name_th', 'name_en', 'color', 'is_visible'],
        required: ['code', 'name_th', 'color'],
        unique: ['code'],
        seed: seedFrom('data/calendars.json'),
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
    },
];
