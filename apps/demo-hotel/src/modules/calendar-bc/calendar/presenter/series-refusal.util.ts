/** A change of a series that was not made, in words. */
import { messageOf, refusalIn } from '@dekui/desktop-shell';

import { isSeriesRefusal } from '../domain/series-guard.util.ts';
import { SERIES_REFUSAL_TEXTS } from './constants/series-refusals.constants.ts';

/** A write that the server did not do: a refusal of a rule by its code. */
export function eventFailureTextOf(error: unknown): string {
    const refusal = refusalIn(error, isSeriesRefusal);
    return refusal === null ? messageOf(error) : SERIES_REFUSAL_TEXTS[refusal.code];
}
