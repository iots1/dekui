/** Why a rule of a contract, or of the stay it booked, refused: in words. */
import { messageOf, refusalIn } from '@dekui/desktop-shell';

import { t } from '../contracts.text.ts';
import type { Breach } from '../domain/types/breach.type.ts';
import type { ContractEndRefusal } from '../domain/types/contract-end-refusal.type.ts';
import type { SigningRefusal } from '../domain/types/signing-refusal.type.ts';
import { isSigningRefusal } from '../domain/usecases/signing.usecase.ts';
import { ENDING_TEXTS, TERMS_TEXTS } from './constants/refusal-texts.constants.ts';

export function signingTextOf(refusal: SigningRefusal): string {
    switch (refusal.code) {
        case 'ALREADY_SIGNED':
            return t('This contract is already signed');
        case 'PAPER_CHANGED':
            return t('The contract was changed meanwhile. Check it, and print it again');
        case 'NO_TENANT_ADDRESS':
            return t("Add the tenant's address in Guests first");
        case 'START_PASSED':
            return t('The start day has passed');
        case 'ROOM_CLOSED':
            return t('Room {room} is closed for maintenance', { room: refusal.room });
        case 'ROOM_TAKEN':
            return t('Room {room} is taken during the contract', { room: refusal.room });
        case 'UNDER_ONE_MONTH':
        case 'LEASE_NEEDS_REGISTRATION':
        case 'NO_RENT':
        case 'NEGATIVE_AMOUNT':
        case 'TOO_MUCH_UP_FRONT':
        case 'DUE_DAY_OUT_OF_RANGE':
            return TERMS_TEXTS[refusal.code];
    }
}

/** A signing that the server did not do, in words: a refusal by its code. */
export function signingFailureTextOf(error: unknown): string {
    const refusal = refusalIn(error, isSigningRefusal);
    return refusal === null ? messageOf(error) : signingTextOf(refusal);
}

export function breachTextOf(breach: Breach): string {
    switch (breach.code) {
        case 'UNDER_HALF_TERM':
            return t('Less than half the term has passed');
        case 'SHORT_NOTICE':
            return t('The notice is shorter than {days} days', { days: breach.days });
        case 'MONEY_OWED':
            return t('Money is still owed');
    }
}

export function endingTextOf(refusal: ContractEndRefusal): string {
    switch (refusal.code) {
        case 'NOT_SIGNED':
        case 'NOTICE_IN_FUTURE':
        case 'ENDS_BEFORE_START':
        case 'ENDS_AFTER_TERM':
        case 'ENDS_BEFORE_NOTICE':
        case 'TERM_NOT_OVER':
        case 'NEGATIVE_AMOUNT':
            return ENDING_TEXTS[refusal.code];
        case 'CANCEL_NOT_BOOKED':
            return t('Only a booked stay can be cancelled');
        case 'STAY_CLOSED':
            return t('Only a booked or checked-in stay can change');
        case 'ROOM_AND_ARRIVAL_FIXED':
            return t('A guest who is in keeps the room and the arrival day');
        case 'DEPARTURE_PASSED':
            return t('The departure day has passed');
        case 'ARRIVAL_PASSED':
            return t('The arrival day has passed');
        case 'NO_NIGHT':
            return t('A stay is at least one night');
        case 'ROOM_CLOSED':
            return t('Room {room} is closed for maintenance', { room: refusal.room });
        case 'ROOM_TAKEN':
            return t('The room is taken on those nights');
    }
}
