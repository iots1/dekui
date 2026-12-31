/** Why the desk refused, in words. */
import { messageOf } from '@dekui/desktop-shell';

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
        case 'STAY_STILL_IN':
            return t(
                'Room {room} is marked for cleaning, but the stay is still checked in. Check out again. ({reason})',
                { room: refusal.room, reason: messageOf(refusal.cause) },
            );
    }
}
