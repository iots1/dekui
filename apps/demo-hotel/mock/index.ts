/** The pretend backend of this application: its tables, and what each one accepts. */
import { seedFrom, todayIso, type IMockResource } from '@dekui/desktop-shell';

import type { ISeedContract } from './interfaces/seed-contract.interface.ts';
import type { ISeedEvent } from './interfaces/seed-event.interface.ts';
import type { ISeedStay } from './interfaces/seed-stay.interface.ts';
import { onCalendar, onToday, startingFrom } from './seed.util.ts';

const reservations = seedFrom('data/reservations.json');
const contracts = seedFrom('data/contracts.json');
const events = seedFrom('data/events.json');

export const mockResources: IMockResource[] = [
    {
        type: 'guests',
        columns: ['name_th', 'name_en', 'phone', 'email', 'address'],
        required: ['name_th', 'phone'],
        seed: seedFrom('data/guests.json'),
    },
    {
        type: 'rooms',
        columns: ['number', 'floor', 'type_code', 'type_th', 'type_en', 'rate', 'status'],
        required: ['number', 'status'],
        unique: ['number'],
        seed: seedFrom('data/rooms.json'),
    },
    {
        type: 'reservations',
        columns: ['guest_id', 'room_id', 'arrival_date', 'departure_date', 'status'],
        required: ['guest_id', 'room_id', 'arrival_date', 'departure_date', 'status'],
        // A file of this application, not something a user can change.
        seed: async () => onToday((await reservations()) as ISeedStay[], todayIso()),
    },
    {
        type: 'contracts',
        columns: [
            'contract_number',
            'status',
            'guest_id',
            'room_id',
            'start_date',
            'months',
            'monthly_rent',
            'deposit_amount',
            'advance_rent',
            'payment_due_day',
            'signed_date',
            'reservation_id',
            'lessor_name',
            'lessor_address',
            'lessor_phone',
            'lessor_signatory',
            'tenant_name',
            'tenant_address',
            'tenant_phone',
            'ended_by',
            'notice_date',
            'move_out_date',
            'damage_amount',
            'unpaid_amount',
            'prepaid_rent',
            'deposit_refund',
            'refund_due_date',
            'tenant_owes',
        ],
        required: ['contract_number', 'status', 'guest_id', 'room_id', 'start_date', 'months'],
        unique: ['contract_number'],
        seed: async () => startingFrom((await contracts()) as ISeedContract[], todayIso()),
    },
    {
        type: 'contract-attachments',
        columns: ['contract_id', 'object_key', 'file_name', 'content_type', 'size'],
        required: ['contract_id', 'object_key', 'file_name'],
        holdsFiles: true,
    },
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
