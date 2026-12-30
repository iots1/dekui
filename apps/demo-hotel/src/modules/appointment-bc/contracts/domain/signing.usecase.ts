/** Marking a contract as signed on paper: it freezes, and the room is booked for its months. */

import type { Outcome } from '../../../../shared/domain/types/outcome.type.ts';
import type { IGuest } from '../../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { IRoom } from '../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { IReservation } from '../../reservations/domain/interfaces/reservation.interface.ts';
import { isRoomFree } from '../../reservations/domain/reservation.model.ts';
import { t } from '../contracts.text.ts';
import { LESSOR } from './constants/lessor.constants.ts';
import { checkTerms, departureOf, termsOf } from './contract.model.ts';
import type { IParties } from './interfaces/parties.interface.ts';
import type { ISigning } from './interfaces/signing.interface.ts';
import type { Contract } from './types/contract.type.ts';

/** The parties as the paper shows them: frozen once signed, current until then. */
export function partiesOf(contract: Contract, guest: IGuest | undefined): IParties {
    const now: IParties = {
        ...LESSOR,
        tenant_name: guest?.name.th ?? guest?.name.en ?? '',
        tenant_address: guest?.address ?? '',
        tenant_phone: guest?.phone ?? '',
    };
    if (contract.status === 'DRAFT') return now;
    const frozen = { ...now };
    for (const field of Object.keys(frozen) as (keyof IParties)[]) {
        frozen[field] = contract[field] ?? '';
    }
    return frozen;
}

export function sign(
    contract: Contract,
    {
        guest,
        room,
        stays,
        today,
    }: { guest: IGuest; room: IRoom; stays: IReservation[]; today: string },
): Outcome<ISigning> {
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
