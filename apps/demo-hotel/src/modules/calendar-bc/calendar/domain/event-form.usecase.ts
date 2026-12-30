/** Between what the dialog asks and what an event is. */
import { addDays, atOf, dayOf, daysOf, timeOf, weekdayIndex } from '@dekui/desktop-shell';

import { t } from '../calendar.text.ts';
import { attendeesOf, type Attendee, type EventDraft } from './event.model.ts';
import { formatRule, parseRule, type Frequency } from './recurrence.usecase.ts';

/** The reminders the dialog offers, in minutes before the start. */
export const REMINDERS = [0, 10, 30, 60, 1440] as const;

export interface EventForm {
    title_th: string;
    title_en: string;
    calendar_id: string;
    is_all_day: boolean;
    start_date: string;
    start_time: string;
    /** For whole days, the last day of the event. */
    end_date: string;
    end_time: string;
    repeat: Frequency | 'NONE';
    interval: number;
    on_0: boolean;
    on_1: boolean;
    on_2: boolean;
    on_3: boolean;
    on_4: boolean;
    on_5: boolean;
    on_6: boolean;
    ends: 'NEVER' | 'ON' | 'AFTER';
    until: string;
    count: number;
    location: string;
    room_id: string;
    attendees: string;
    remind_0: boolean;
    remind_10: boolean;
    remind_30: boolean;
    remind_60: boolean;
    remind_1440: boolean;
    description: string;
}

const WEEK = [0, 1, 2, 3, 4, 5, 6] as const;

export function formOf(draft: EventDraft): Partial<EventForm> {
    const rule = parseRule(draft.recurrence_rule);
    const { first, last } = daysOf({
        start: draft.starts_at,
        end: draft.ends_at,
        isAllDay: draft.is_all_day,
    });
    const startDay = weekdayIndex(first);
    const byDay =
        rule?.byDay.length === undefined || rule.byDay.length === 0 ? [startDay] : rule.byDay;
    let ends: EventForm['ends'] = 'NEVER';
    if (rule !== null && rule.count !== null) ends = 'AFTER';
    else if (rule !== null && rule.until !== null) ends = 'ON';
    const form: Partial<EventForm> = {
        title_th: draft.title_th,
        title_en: draft.title_en ?? '',
        calendar_id: draft.calendar_id,
        is_all_day: draft.is_all_day,
        start_date: first,
        start_time: draft.is_all_day ? '09:00' : timeOf(draft.starts_at),
        end_date: draft.is_all_day ? last : dayOf(draft.ends_at),
        end_time: draft.is_all_day ? '10:00' : timeOf(draft.ends_at),
        repeat: rule?.freq ?? 'NONE',
        interval: rule?.interval ?? 1,
        ends,
        until: rule?.until ?? addDays(first, 30),
        count: rule?.count ?? 10,
        location: draft.location ?? '',
        room_id: draft.room_id ?? '',
        attendees: (draft.attendees ?? []).map((a) => a.name).join('\n'),
        description: draft.description ?? '',
    };
    for (const day of WEEK) form[`on_${day}`] = byDay.includes(day);
    for (const minutes of REMINDERS) {
        form[`remind_${minutes}`] = (draft.reminder_minutes ?? []).includes(minutes);
    }
    return form;
}

const timesOf = (form: Partial<EventForm>): { starts_at: string; ends_at: string } => {
    const startDate = form.start_date ?? '';
    const endDate = form.end_date ?? startDate;
    if (form.is_all_day === true) {
        return { starts_at: atOf(startDate), ends_at: atOf(addDays(endDate, 1)) };
    }
    return {
        starts_at: `${startDate}T${form.start_time ?? '00:00'}`,
        ends_at: `${endDate}T${form.end_time ?? '00:00'}`,
    };
};

function ruleOf(form: Partial<EventForm>): string | null {
    const { repeat = 'NONE', ends = 'NEVER' } = form;
    if (repeat === 'NONE') return null;
    return formatRule({
        freq: repeat,
        interval: Math.floor(form.interval ?? 1),
        byDay: WEEK.filter((day) => form[`on_${day}`] === true),
        until: ends === 'ON' ? (form.until ?? null) : null,
        count: ends === 'AFTER' ? Math.floor(form.count ?? 1) : null,
    });
}

const orNull = (text: string | null | undefined): string | null => {
    const trimmed = (text ?? '').trim();
    return trimmed === '' ? null : trimmed;
};

export function draftFromForm(
    form: Partial<EventForm>,
    before: Attendee[] | null = null,
): EventDraft {
    return {
        calendar_id: form.calendar_id ?? '',
        title_th: (form.title_th ?? '').trim(),
        title_en: orNull(form.title_en),
        description: orNull(form.description),
        location: orNull(form.location),
        room_id: orNull(form.room_id),
        is_all_day: form.is_all_day === true,
        ...timesOf(form),
        recurrence_rule: ruleOf(form),
        recurring_event_id: null,
        original_starts_at: null,
        status: 'CONFIRMED',
        attendees: attendeesOf(form.attendees ?? '', before),
        reminder_minutes: REMINDERS.filter((minutes) => form[`remind_${minutes}`] === true),
    };
}

/** What the fields cannot tell alone. */
export function checkForm(form: Partial<EventForm>): { field: keyof EventForm; message: string }[] {
    const problems: { field: keyof EventForm; message: string }[] = [];
    const { start_date, end_date, repeat = 'NONE', ends } = form;
    const isTimed = form.is_all_day !== true;
    const hasTimes = !isTimed || (form.start_time !== undefined && form.end_time !== undefined);
    if (start_date !== undefined && end_date !== undefined && hasTimes) {
        const { starts_at, ends_at } = timesOf(form);
        if (ends_at <= starts_at) {
            problems.push({
                field: end_date < start_date ? 'end_date' : 'end_time',
                message: t('The end must come after the start'),
            });
        }
    }
    if (repeat === 'NONE') return problems;
    if (!((form.interval ?? 0) >= 1)) {
        problems.push({ field: 'interval', message: t('Type 1 or more') });
    }
    if (repeat === 'WEEKLY' && WEEK.every((day) => form[`on_${day}`] !== true)) {
        problems.push({ field: 'on_1', message: t('Choose at least one day') });
    }
    if (ends === 'ON' && (form.until ?? '') < (start_date ?? '')) {
        problems.push({ field: 'until', message: t('The series must end after it starts') });
    }
    if (ends === 'AFTER' && !((form.count ?? 0) >= 1)) {
        problems.push({ field: 'count', message: t('Type 1 or more') });
    }
    return problems;
}
