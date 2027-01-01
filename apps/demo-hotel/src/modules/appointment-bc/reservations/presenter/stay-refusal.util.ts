/** Why a stay rule refused, in words. */
import { messageOf, refusalIn } from '@dekui/desktop-shell';

import { isCheckOutRefusal } from '../domain/check-out-refusal-guard.util.ts';
import type { StayRefusal } from '../domain/types/stay-refusal.type.ts';
import { t } from '../reservations.text.ts';

export function stayRefusalTextOf(refusal: StayRefusal): string {
    switch (refusal.code) {
        case 'CHECK_IN_NOT_BOOKED':
            return t('Only a booked stay can be checked in');
        case 'NOT_DUE':
            return t('The guest is not due yet');
        case 'STAY_ENDED':
            return t('This stay has already ended');
        case 'ROOM_NOT_READY':
            return t('Room {room} is not ready', { room: refusal.room });
        case 'NOT_CHECKED_IN':
            return t('The guest is not checked in');
        case 'CANCEL_NOT_BOOKED':
            return t('Only a booked stay can be cancelled');
        case 'ARRIVAL_PASSED':
            return t('The arrival day has passed');
        case 'NO_NIGHT':
            return t('A stay is at least one night');
        case 'ROOM_TAKEN':
            return t('The room is taken on those nights');
        case 'STAY_CLOSED':
            return t('Only a booked or checked-in stay can change');
        case 'ROOM_AND_ARRIVAL_FIXED':
            return t('A guest who is in keeps the room and the arrival day');
        case 'DEPARTURE_PASSED':
            return t('The departure day has passed');
        case 'ROOM_CLOSED':
            return t('Room {room} is closed for maintenance', { room: refusal.room });
    }
}

/** A write that the server did not do, in words: a refusal by its code. */
export function stayFailureTextOf(error: unknown): string {
    const refusal = refusalIn(error, isCheckOutRefusal);
    return refusal === null ? messageOf(error) : stayRefusalTextOf(refusal);
}
