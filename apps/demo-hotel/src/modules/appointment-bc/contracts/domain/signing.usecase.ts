/** Marking a contract as signed on paper: it freezes, and the room is booked for its months. */
import type { Guest } from '../../../guest-bc/guests/domain/guest.model.ts';
import type { Room } from '../../../property-bc/rooms/domain/room.model.ts';
import {
    isRoomFree,
    type Reservation,
    type ReservationDraft,
} from '../../reservations/domain/reservation.model.ts';
import { t } from '../contracts.text.ts';
import {
    checkTerms,
    departureOf,
    LESSOR,
    termsOf,
    type Contract,
    type Parties,
    type SignedContract,
} from './contract.model.ts';

/** The parties as the paper shows them: frozen once signed, current until then. */
export function partiesOf(contract: Contract, guest: Guest | undefined): Parties {
    const now: Parties = {
        ...LESSOR,
        tenant_name: guest?.name.th ?? guest?.name.en ?? '',
        tenant_address: guest?.address ?? '',
        tenant_phone: guest?.phone ?? '',
    };
    if (contract.status === 'DRAFT') return now;
    const frozen = { ...now };
    for (const field of Object.keys(frozen) as (keyof Parties)[]) {
        frozen[field] = contract[field] ?? '';
    }
    return frozen;
}

export interface Signing {
    contract: SignedContract;
    stay: ReservationDraft;
}

export type SigningOutcome =
    { result: Signing; error?: undefined } | { result?: undefined; error: string };

export function sign(
    contract: Contract,
    {
        guest,
        room,
        stays,
        today,
    }: { guest: Guest; room: Room; stays: Reservation[]; today: string },
): SigningOutcome {
    if (contract.status !== 'DRAFT') return { error: t('This contract is already signed') };
    const [problem] = checkTerms(contract);
    if (problem !== undefined) return { error: problem.message };
    if ((guest.address ?? '').trim() === '') {
        return { error: t("Add the tenant's address in Guests first") };
    }
    if (room.status === 'MAINTENANCE') {
        return { error: t('Room {room} is closed for maintenance', { room: room.number }) };
    }
    if (contract.start_date < today) return { error: t('The start day has passed') };
    const departure = departureOf(contract);
    if (!isRoomFree(stays, room.id, contract.start_date, departure)) {
        return { error: t('Room {room} is taken during the contract', { room: room.number }) };
    }
    return {
        result: {
            contract: {
                ...termsOf(contract),
                contract_number: contract.contract_number,
                ...partiesOf(contract, guest),
                status: 'SIGNED',
                signed_date: today,
            },
            stay: {
                guest_id: contract.guest_id,
                room_id: contract.room_id,
                arrival_date: contract.start_date,
                departure_date: departure,
                status: 'BOOKED',
            },
        },
    };
}
