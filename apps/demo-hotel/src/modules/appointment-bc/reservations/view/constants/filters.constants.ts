import type { StayView } from '../../domain/types/stay-view.type.ts';
import { t } from '../../reservations.text.ts';

export const STAY_FILTERS: readonly { value: StayView; label: string }[] = [
    { value: 'arrivals', label: t('Arrivals today') },
    { value: 'in-house', label: t('In house') },
    { value: 'departures', label: t('Departures today') },
    { value: 'all', label: t('All reservations') },
];
