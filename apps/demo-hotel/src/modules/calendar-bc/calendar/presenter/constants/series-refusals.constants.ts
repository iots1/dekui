import { t } from '../../calendar.text.ts';
import type { SeriesRefusal } from '../../domain/types/series-refusal.type.ts';

export const SERIES_REFUSAL_TEXTS: Readonly<Record<SeriesRefusal['code'], string>> = {
    EVENT_CHANGED: t('This event was changed meanwhile. Open it again'),
};
