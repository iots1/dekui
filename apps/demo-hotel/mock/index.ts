/** The pretend backend of this application: its tables, and what each one accepts. */
import { seedFrom, todayIso, type MockResource } from '@dekui/desktop-shell';

import { onToday, startingFrom, type SeedContract, type SeedStay } from './seed.util.ts';

const reservations = seedFrom('data/reservations.json');
const contracts = seedFrom('data/contracts.json');

export const mockResources: MockResource[] = [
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
        seed: async () => onToday((await reservations()) as SeedStay[], todayIso()),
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
        seed: async () => startingFrom((await contracts()) as SeedContract[], todayIso()),
    },
    {
        type: 'contract-attachments',
        columns: ['contract_id', 'object_key', 'file_name', 'content_type', 'size'],
        required: ['contract_id', 'object_key', 'file_name'],
        holdsFiles: true,
    },
];
