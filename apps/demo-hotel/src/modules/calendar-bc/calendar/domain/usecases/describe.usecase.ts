/** What a rule and a reminder are told by. The page picks the words. */
import { DAY_MINUTES, HOUR_MINUTES } from '@dekui/desktop-shell';

import type { IRule } from '../interfaces/rule.interface.ts';
import type { ReminderLead } from '../types/reminder-lead.type.ts';
import { parseRule } from './recurrence.usecase.ts';

/**
 * Null for an event that happens once, and for a rule that cannot be read. Only a weekly rule is
 * told with its weekdays.
 */
export function rulePartsOf(text: string | null): IRule | null {
    const rule = parseRule(text);
    if (rule === null) return null;
    return { ...rule, byDay: rule.freq === 'WEEKLY' ? rule.byDay : [] };
}

export const isUnreadRule = (text: string | null): boolean =>
    text !== null && parseRule(text) === null;

export function reminderLeadOf(minutes: number): ReminderLead {
    if (minutes === 0) return { code: 'AT_START' };
    if (minutes === HOUR_MINUTES) return { code: 'ONE_HOUR' };
    if (minutes === DAY_MINUTES) return { code: 'ONE_DAY' };
    return { code: 'MINUTES', count: minutes };
}
