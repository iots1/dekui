/** A rule and a reminder, said in words. */
import { formatDateLong } from '@dekui/desktop-shell';

import { t, weekdayName } from '../calendar.text.ts';
import type { Frequency } from '../domain/types/frequency.type.ts';
import { isUnreadRule, reminderLeadOf, rulePartsOf } from '../domain/usecases/describe.usecase.ts';

function everyOf(freq: Frequency, count: number): string {
    switch (freq) {
        case 'DAILY':
            return count === 1 ? t('Every day') : t('Every {count} days', { count });
        case 'WEEKLY':
            return count === 1 ? t('Every week') : t('Every {count} weeks', { count });
        case 'MONTHLY':
            return count === 1 ? t('Every month') : t('Every {count} months', { count });
        case 'YEARLY':
            return count === 1 ? t('Every year') : t('Every {count} years', { count });
    }
}

/** Empty for an event that happens once. */
export function describeRule(text: string | null): string {
    if (isUnreadRule(text)) return t('Rule not understood: shown once');
    const rule = rulePartsOf(text);
    if (rule === null) return '';
    const parts = [everyOf(rule.freq, rule.interval)];
    if (rule.byDay.length > 0) {
        const days = rule.byDay.map(weekdayName).join(', ');
        parts.push(t('on {days}', { days }));
    }
    if (rule.until !== null) parts.push(t('until {day}', { day: formatDateLong(rule.until) }));
    if (rule.count !== null) parts.push(t('{count} times', { count: rule.count }));
    return parts.join(' ');
}

export function describeReminder(minutes: number): string {
    const lead = reminderLeadOf(minutes);
    switch (lead.code) {
        case 'AT_START':
            return t('At the start');
        case 'ONE_HOUR':
            return t('1 hour before');
        case 'ONE_DAY':
            return t('1 day before');
        case 'MINUTES':
            return t('{count} min before', { count: lead.count });
    }
}
