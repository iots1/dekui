/** Marking a contract as signed on paper: it freezes, and the room is booked for its months. */
import { guardOf, isNumber, isText, keyOf, type Guard } from '@dekui/desktop-shell';

import type { Outcome } from '../../../../../shared/domain/types/outcome.type.ts';
import type { IGuest } from '../../../../guest-bc/guests/domain/models/guest.model.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/models/room.model.ts';
import type { IReservation } from '../../../reservations/domain/models/reservation.model.ts';
import { isRoomFree } from '../../../reservations/domain/usecases/occupancy.usecase.ts';
import { LESSOR } from '../constants/lessor.constants.ts';
import { SIGNING_REFUSAL_NAMES_ROOM } from '../constants/refusals.constants.ts';
import type { IContractPaper } from '../interfaces/contract-paper.interface.ts';
import type { IParties } from '../interfaces/parties.interface.ts';
import type { ISigning } from '../interfaces/signing.interface.ts';
import type { IContract } from '../models/contract.model.ts';
import type { SigningRefusal } from '../types/signing-refusal.type.ts';
import { checkTerms, departureOf, termsOf } from './terms.usecase.ts';

/** The parties as the paper shows them: frozen once signed, current until then. */
export function partiesOf(contract: IContract, guest: IGuest | undefined): IParties {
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

/** The paper of a draft as it is shown and printed now. */
export const paperOf = (contract: IContract, guest: IGuest | undefined): IContractPaper => ({
    ...termsOf(contract),
    ...partiesOf(contract, guest),
});

function isSamePaper(shown: IContractPaper, stored: IContractPaper): boolean {
    const fields = new Map(Object.entries(shown));
    return Object.entries(stored).every(([field, value]) => fields.get(field) === value);
}

export const isContractPaper: Guard<IContractPaper> = guardOf<IContractPaper>({
    guest_id: isText,
    room_id: isText,
    start_date: isText,
    months: isNumber,
    monthly_rent: isNumber,
    deposit_amount: isNumber,
    advance_rent: isNumber,
    payment_due_day: isNumber,
    lessor_name: isText,
    lessor_address: isText,
    lessor_phone: isText,
    lessor_signatory: isText,
    tenant_name: isText,
    tenant_address: isText,
    tenant_phone: isText,
});

const isSigningCode = guardOf<{ code: SigningRefusal['code'] }>({
    code: keyOf(SIGNING_REFUSAL_NAMES_ROOM),
});

export const isSigningRefusal = (value: unknown): value is SigningRefusal =>
    isSigningCode(value) &&
    (!SIGNING_REFUSAL_NAMES_ROOM[value.code] || ('room' in value && isText(value.room)));

/** `shown` is the paper that was confirmed as signed: a draft changed since is not that paper. */
export function sign(
    contract: IContract,
    {
        guest,
        room,
        stays,
        today,
        shown,
    }: {
        guest: IGuest;
        room: IRoom;
        stays: IReservation[];
        today: string;
        shown?: IContractPaper;
    },
): Outcome<ISigning, SigningRefusal> {
    if (contract.status !== 'DRAFT') return { error: { code: 'ALREADY_SIGNED' } };
    if (shown !== undefined && !isSamePaper(shown, paperOf(contract, guest))) {
        return { error: { code: 'PAPER_CHANGED' } };
    }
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
