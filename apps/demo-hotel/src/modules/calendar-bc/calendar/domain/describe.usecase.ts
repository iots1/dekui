/** A rule and a reminder, said in words. */
import { addDays, formatDateLong, formatWeekday } from '@dekui/desktop-shell';

import { t } from '../calendar.text.ts';
import { parseRule } from './recurrence.usecase.ts';
import type { Frequency } from './types/frequency.type.ts';

/** A Sunday, to name the weekdays by. */
const A_SUNDAY = '2027-01-03';

function everyOf(freq: Frequency, count: number): string {
    if (freq === 'DAILY') return count === 1 ? t('Every day') : t('Every {count} days', { count });
    if (freq === 'WEEKLY') {
        return count === 1 ? t('Every week') : t('Every {count} weeks', { count });
    }
    if (freq === 'MONTHLY') {
        return count === 1 ? t('Every month') : t('Every {count} months', { count });
    }
    return count === 1 ? t('Every year') : t('Every {count} years', { count });
}

/** Empty for an event that happens once. */
export function describeRule(text: string | null): string {
    const rule = parseRule(text);
    if (rule === null) return '';
    const parts = [everyOf(rule.freq, rule.interval)];
    if (rule.freq === 'WEEKLY' && rule.byDay.length > 0) {
        const days = rule.byDay.map((day) => formatWeekday(addDays(A_SUNDAY, day))).join(', ');
        parts.push(t('on {days}', { days }));
    }
    if (rule.until !== null) parts.push(t('until {day}', { day: formatDateLong(rule.until) }));
    if (rule.count !== null) parts.push(t('{count} times', { count: rule.count }));
    return parts.join(' ');
}

export function describeReminder(minutes: number): string {
    if (minutes === 0) return t('At the start');
    if (minutes === 60) return t('1 hour before');
    if (minutes === 1440) return t('1 day before');
    return t('{count} min before', { count: minutes });
}
