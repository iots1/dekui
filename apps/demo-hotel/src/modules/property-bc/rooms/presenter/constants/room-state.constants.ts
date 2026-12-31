import type { RoomState } from '../../domain/types/room-state.type.ts';
import { t } from '../../rooms.text.ts';

export const ROOM_STATE_LABELS: Readonly<Record<RoomState, string>> = {
    ready: t('Ready'),
    arriving: t('Arriving'),
    occupied: t('Occupied'),
    cleaning: t('Cleaning'),
    maintenance: t('Maintenance'),
};
