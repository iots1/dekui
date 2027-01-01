/** Why the desk refused, in words. */
import { messageOf, refusalIn } from '@dekui/desktop-shell';

import { isDeskRefusal } from '../domain/desk-refusal-guard.util.ts';
import type { DeskRefusal } from '../domain/types/desk-refusal.type.ts';
import { t } from '../rooms.text.ts';

export function deskRefusalTextOf(refusal: DeskRefusal): string {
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
    }
}

/** A write that the server did not do, in words: a refusal by its code. */
export function deskFailureTextOf(error: unknown): string {
    const refusal = refusalIn(error, isDeskRefusal);
    return refusal === null ? messageOf(error) : deskRefusalTextOf(refusal);
}
