/** Marking a contract as signed on paper: it freezes, and the room is booked for its months. */

import type { Outcome } from '../../../../shared/domain/types/outcome.type.ts';
import type { IGuest } from '../../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { IRoom } from '../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { IReservation } from '../../reservations/domain/interfaces/reservation.interface.ts';
import { isRoomFree } from '../../reservations/domain/reservation.model.ts';
import { LESSOR } from './constants/lessor.constants.ts';
import { checkTerms, departureOf, termsOf } from './contract.model.ts';
import type { IParties } from './interfaces/parties.interface.ts';
import type { ISigningWriters } from './interfaces/signing-writers.interface.ts';
import type { ISigning } from './interfaces/signing.interface.ts';
import type { BookedNotSigned } from './types/booked-not-signed.type.ts';
import type { Contract } from './types/contract.type.ts';
import type { SigningRefusal } from './types/signing-refusal.type.ts';

/** The parties as the paper shows them: frozen once signed, current until then. */
export function partiesOf(contract: Contract, guest: IGuest | undefined): IParties {
    if (contract.status === 'DRAFT') {
        return {
            ...LESSOR,
            tenant_name: guest?.name.th ?? guest?.name.en ?? '',
            tenant_address: guest?.address ?? '',
            tenant_phone: guest?.phone ?? '',
        };
    }
    return {
        lessor_name: contract.lessor_name ?? '',
        lessor_address: contract.lessor_address ?? '',
        lessor_phone: contract.lessor_phone ?? '',
        lessor_signatory: contract.lessor_signatory ?? '',
        tenant_name: contract.tenant_name ?? '',
        tenant_address: contract.tenant_address ?? '',
        tenant_phone: contract.tenant_phone ?? '',
    };
}

/** Writes what `sign` answered: the stay, then the contract that names it. */
export async function writeSigning(
    contractId: string,
    { contract, stay }: ISigning,
    { reservations, contracts }: ISigningWriters,
): Promise<Outcome<null, BookedNotSigned>> {
    // A server does both in one transaction.
    const { id } = await reservations.create(stay);
    try {
        await contracts.saveSigned(contractId, contract, id);
    } catch (error) {
        return { error: { code: 'BOOKED_NOT_SIGNED', cause: error } };
    }
    return { result: null };
}

export function sign(
    contract: Contract,
    {
        guest,
        room,
        stays,
        today,
    }: { guest: IGuest; room: IRoom; stays: IReservation[]; today: string },
): Outcome<ISigning, SigningRefusal> {
    if (contract.status !== 'DRAFT') return { error: { code: 'ALREADY_SIGNED' } };
    const [problem] = checkTerms(contract);
    if (problem !== undefined) return { error: { code: problem.code } };
    if ((guest.address ?? '').trim() === '') {
        return { error: { code: 'NO_TENANT_ADDRESS' } };
    }
    if (room.status === 'MAINTENANCE') {
        return { error: { code: 'ROOM_CLOSED', room: room.number } };
    }
    if (contract.start_date < today) return { error: { code: 'START_PASSED' } };
    const departure = departureOf(contract);
    if (!isRoomFree(stays, room.id, contract.start_date, departure)) {
        return { error: { code: 'ROOM_TAKEN', room: room.number } };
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
