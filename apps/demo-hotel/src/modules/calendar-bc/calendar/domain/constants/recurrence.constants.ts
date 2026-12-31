import type { Frequency } from '../types/frequency.type.ts';

export const RULE_WEEKDAYS: readonly string[] = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
export const FREQUENCIES: readonly Frequency[] = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'];
/** Dates are compared as text, which fails past the year 9999: a longer step could get there. */
export const MAX_RULE_INTERVAL = 999;
