/** Between what the dialog asks and what an event is. */
import { addDays, atOf, dayOf, daysOf, timeOf, weekdayIndex } from '@dekui/desktop-shell';

import { WEEKDAYS } from '../../constants/weekdays.constants.ts';
import { MAX_RULE_INTERVAL } from '../constants/recurrence.constants.ts';
import { REMINDERS } from '../constants/reminders.constants.ts';
import type { IEventDraft } from '../interfaces/event-draft.interface.ts';
import type { IEventFormProblem } from '../interfaces/event-form-problem.interface.ts';
import type { IEventForm } from '../interfaces/event-form.interface.ts';
import type { IAttendee } from '../models/attendee.model.ts';
import { attendeesOf } from './event-draft.usecase.ts';
import { formatRule, parseRule } from './recurrence.usecase.ts';

export function formOf(draft: IEventDraft): Partial<IEventForm> {
    const rule = parseRule(draft.recurrence_rule);
    const { first, last } = daysOf({
        start: draft.starts_at,
        end: draft.ends_at,
        isAllDay: draft.is_all_day,
    });
    const startDay = weekdayIndex(first);
    const byDay =
        rule?.byDay.length === undefined || rule.byDay.length === 0 ? [startDay] : rule.byDay;
    let ends: IEventForm['ends'] = 'NEVER';
    if (rule !== null && rule.count !== null) ends = 'AFTER';
    else if (rule !== null && rule.until !== null) ends = 'ON';
    const form: Partial<IEventForm> = {
        title_th: draft.title.th ?? '',
        title_en: draft.title.en ?? '',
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
        attendees: (draft.attendees ?? []).map(({ name }) => name).join('\n'),
        description: draft.description ?? '',
    };
    for (const day of WEEKDAYS) form[`is_on_${day}`] = byDay.includes(day);
    for (const minutes of REMINDERS) {
        form[`should_remind_${minutes}`] = (draft.reminder_minutes ?? []).includes(minutes);
    }
    return form;
}

const timesOf = (form: Partial<IEventForm>): { starts_at: string; ends_at: string } => {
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

function ruleOf(form: Partial<IEventForm>): string | null {
    const { repeat = 'NONE', ends = 'NEVER' } = form;
    if (repeat === 'NONE') return null;
    return formatRule({
        freq: repeat,
        interval: Math.floor(form.interval ?? 1),
        byDay: WEEKDAYS.filter((day) => form[`is_on_${day}`] === true),
        until: ends === 'ON' ? (form.until ?? null) : null,
        count: ends === 'AFTER' ? Math.floor(form.count ?? 1) : null,
    });
}

/**
 * The rule to write after the form. While the repeat fields say what they were shown with, the text
 * stays: it may hold more than the form can show, or be one that cannot be read here.
 */
export function ruleAfterEdit(before: IEventDraft, form: Partial<IEventForm>): string | null {
    const typed = ruleOf(form);
    return typed === ruleOf(formOf(before)) ? before.recurrence_rule : typed;
}

const orNull = (text: string | null | undefined): string | null => {
    const trimmed = (text ?? '').trim();
    return trimmed === '' ? null : trimmed;
};

export function draftFromForm(
    form: Partial<IEventForm>,
    before: IAttendee[] | null = null,
): IEventDraft {
    return {
        calendar_id: form.calendar_id ?? '',
        title: { th: (form.title_th ?? '').trim(), en: orNull(form.title_en) },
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
        reminder_minutes: REMINDERS.filter((minutes) => form[`should_remind_${minutes}`] === true),
    };
}

/** What the fields cannot tell alone. */
export function checkForm(form: Partial<IEventForm>): IEventFormProblem[] {
    const problems: IEventFormProblem[] = [];
    const { start_date, end_date, repeat = 'NONE', ends } = form;
    const isTimed = form.is_all_day !== true;
    const hasTimes = !isTimed || (form.start_time !== undefined && form.end_time !== undefined);
    if (start_date !== undefined && end_date !== undefined && hasTimes) {
        const { starts_at, ends_at } = timesOf(form);
        if (ends_at <= starts_at) {
            problems.push({
                field: end_date < start_date ? 'end_date' : 'end_time',
                code: 'END_NOT_AFTER_START',
            });
        }
    }
    if (repeat === 'NONE') return problems;
    if (!((form.interval ?? 0) >= 1)) {
        problems.push({ field: 'interval', code: 'BELOW_ONE' });
    }
    if ((form.interval ?? 0) > MAX_RULE_INTERVAL) {
        problems.push({ field: 'interval', code: 'ABOVE_LIMIT' });
    }
    if (repeat === 'WEEKLY' && WEEKDAYS.every((day) => form[`is_on_${day}`] !== true)) {
        problems.push({ field: 'is_on_1', code: 'NO_WEEKDAY' });
    }
    if (ends === 'ON' && (form.until ?? '') < (start_date ?? '')) {
        problems.push({ field: 'until', code: 'SERIES_ENDS_BEFORE_START' });
    }
    if (ends === 'AFTER' && !((form.count ?? 0) >= 1)) {
        problems.push({ field: 'count', code: 'BELOW_ONE' });
    }
    return problems;
}
