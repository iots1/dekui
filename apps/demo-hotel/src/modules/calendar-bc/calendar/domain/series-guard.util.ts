import { guardOf, isText, keyOf, nullOr, type Guard } from '@dekui/desktop-shell';

import { MOMENT_PATTERN } from './constants/moment.constants.ts';
import { SCOPES } from './constants/scope.constants.ts';
import type { ISeriesRemoval } from './interfaces/series-removal.interface.ts';
import type { IShownOccurrence } from './interfaces/shown-occurrence.interface.ts';
import type { SeriesRefusal } from './types/series-refusal.type.ts';

/** Days are counted from these, so their shape is looked at. */
const isMoment = (value: unknown): value is string => isText(value) && MOMENT_PATTERN.test(value);

export const isShownOccurrence: Guard<IShownOccurrence> = guardOf<IShownOccurrence>({
    original_starts_at: nullOr(isText),
    starts_at: isMoment,
    ends_at: isMoment,
    recurrence_rule: nullOr(isText),
});

export const isSeriesRemoval: Guard<ISeriesRemoval> = guardOf<ISeriesRemoval>({
    scope: keyOf(SCOPES),
    shown: isShownOccurrence,
});

export const isSeriesRefusal: Guard<SeriesRefusal> = guardOf<SeriesRefusal>({
    code: keyOf<SeriesRefusal['code']>({ EVENT_CHANGED: true }),
});
