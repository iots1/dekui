/** The tables of this context in the pretend backend, and what each one accepts. */
import { todayIso } from '@dekui/desktop-shell';
import { seedFrom, type IMockResource } from '@dekui/desktop-shell/mock';

import { CONTRACT_ACTIONS } from '../contracts/domain/constants/actions.constants.ts';
import { CONTRACTS_PERMISSIONS } from '../contracts/domain/constants/permissions.constants.ts';
import { STAY_ACTIONS } from '../reservations/domain/constants/actions.constants.ts';
import { RESERVATIONS_PERMISSIONS } from '../reservations/domain/constants/permissions.constants.ts';
import {
    contractCreateNeedOf,
    contractUpdateNeedOf,
    hasActiveStay,
    stayCreateNeedOf,
    stayUpdateNeedOf,
} from './access.util.ts';
import { endSignedContract, signContract } from './contract-actions.util.ts';
import type { ISeedContract } from './interfaces/seed-contract.interface.ts';
import type { ISeedStay } from './interfaces/seed-stay.interface.ts';
import { onToday, startingFrom } from './seed.util.ts';
import { checkInStay, checkOutStay } from './stay-actions.util.ts';

const reservations = seedFrom('data/reservations.json');
const contracts = seedFrom('data/contracts.json');

export const mockResources: IMockResource[] = [
    {
        type: 'reservations',
        columns: ['guest_id', 'room_id', 'arrival_date', 'departure_date', 'status'],
        required: ['guest_id', 'room_id', 'arrival_date', 'departure_date', 'status'],
        // A file of this application, not something a user can change.
        seed: async () => onToday((await reservations()) as ISeedStay[], todayIso()),
        permissions: {
            read: [
                RESERVATIONS_PERMISSIONS.list,
                RESERVATIONS_PERMISSIONS.calendar,
                // The page of a contract looks at the stays of the room before it signs.
                CONTRACTS_PERMISSIONS.document,
            ],
            create: stayCreateNeedOf,
            update: stayUpdateNeedOf,
        },
        actions: {
            [STAY_ACTIONS.checkIn]: {
                permission: RESERVATIONS_PERMISSIONS.checkIn,
                run: checkInStay,
            },
            [STAY_ACTIONS.checkOut]: {
                permission: RESERVATIONS_PERMISSIONS.checkOut,
                run: checkOutStay,
            },
        },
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
        permissions: {
            read: [CONTRACTS_PERMISSIONS.list, CONTRACTS_PERMISSIONS.document],
            create: contractCreateNeedOf,
            update: contractUpdateNeedOf,
            delete: CONTRACTS_PERMISSIONS.delete,
        },
        actions: {
            [CONTRACT_ACTIONS.sign]: {
                permission: CONTRACTS_PERMISSIONS.sign,
                run: signContract,
            },
            [CONTRACT_ACTIONS.end]: {
                permission: CONTRACTS_PERMISSIONS.end,
                run: endSignedContract,
            },
        },
    },
    {
        type: 'contract-attachments',
        columns: ['contract_id', 'object_key', 'file_name', 'content_type', 'size'],
        required: ['contract_id', 'object_key', 'file_name'],
        holdsFiles: true,
        permissions: {
            read: CONTRACTS_PERMISSIONS.document,
            create: CONTRACTS_PERMISSIONS.attachFile,
            delete: CONTRACTS_PERMISSIONS.removeFile,
            download: CONTRACTS_PERMISSIONS.readFile,
        },
        conditions: { [CONTRACTS_PERMISSIONS.readFile]: hasActiveStay },
    },
];
