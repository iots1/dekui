/** The form of an event. */
import { openFormDialog, type FormSave } from '@dekui/desktop-shell';

import { t, weekdayName } from '../../calendar.text.ts';
import { WEEKDAYS } from '../../constants/weekdays.constants.ts';
import type { IEventForm } from '../../domain/interfaces/event-form.interface.ts';
import type { IEventDialogOptions } from '../interfaces/event-dialog-options.interface.ts';

/** -> what was saved, or null when cancelled. */
export function askEvent<Saved>(
    { title, values, calendars, rooms, check }: IEventDialogOptions,
    save: FormSave<IEventForm, Saved>,
): Promise<Saved | null> {
    const isTimed = (values: Partial<IEventForm>): boolean => values.is_all_day !== true;
    const isRepeating = (values: Partial<IEventForm>): boolean =>
        values.repeat !== undefined && values.repeat !== 'NONE';
    const isWeekly = (values: Partial<IEventForm>): boolean => values.repeat === 'WEEKLY';

    return openFormDialog<IEventForm, Saved>({
        title,
        values,
        check,
        save,
        schema: [
            {
                title: t('Event'),
                groups: [
                    {
                        fields: [
                            { name: 'title_th', label: t('Title (Thai)'), required: true, span: 6 },
                            { name: 'title_en', label: t('Title (English)'), span: 6 },
                            {
                                name: 'calendar_id',
                                label: t('Calendar'),
                                type: 'select',
                                options: calendars,
                                required: true,
                                span: 6,
                            },
                            { name: 'is_all_day', label: t('All day'), type: 'checkbox', span: 6 },
                        ],
                    },
                    {
                        title: t('When'),
                        fields: [
                            {
                                name: 'start_date',
                                label: t('Start day'),
                                type: 'date',
                                required: true,
                                // An end left behind the new start would only be an error.
                                onChange(value, form): void {
                                    const end = form.get('end_date');
                                    if (value !== null && typeof end === 'string' && end < value) {
                                        form.fill('end_date', value);
                                    }
                                },
                            },
                            {
                                name: 'start_time',
                                label: t('Start time'),
                                type: 'time',
                                isVisible: isTimed,
                                required: isTimed,
                            },
                            { name: 'end_date', label: t('End day'), type: 'date', required: true },
                            {
                                name: 'end_time',
                                label: t('End time'),
                                type: 'time',
                                isVisible: isTimed,
                                required: isTimed,
                            },
                        ],
                    },
                    {
                        title: t('Repeat'),
                        fields: [
                            {
                                name: 'repeat',
                                label: t('Repeats'),
                                type: 'select',
                                required: true,
                                span: 4,
                                options: [
                                    { value: 'NONE', code: '0', label: t('Does not repeat') },
                                    { value: 'DAILY', code: '1', label: t('Daily') },
                                    { value: 'WEEKLY', code: '2', label: t('Weekly') },
                                    { value: 'MONTHLY', code: '3', label: t('Monthly') },
                                    { value: 'YEARLY', code: '4', label: t('Yearly') },
                                ],
                            },
                            {
                                name: 'interval',
                                label: t('Every'),
                                type: 'number',
                                span: 2,
                                isVisible: isRepeating,
                            },
                            {
                                name: 'ends',
                                label: t('Ends'),
                                type: 'select',
                                required: true,
                                isVisible: isRepeating,
                                options: [
                                    { value: 'NEVER', code: '1', label: t('Never') },
                                    { value: 'ON', code: '2', label: t('On a day') },
                                    {
                                        value: 'AFTER',
                                        code: '3',
                                        label: t('After a number of times'),
                                    },
                                ],
                            },
                            {
                                name: 'until',
                                label: t('Until'),
                                type: 'date',
                                isVisible: (values) => isRepeating(values) && values.ends === 'ON',
                            },
                            {
                                name: 'count',
                                label: t('Times'),
                                type: 'number',
                                isVisible: (values) =>
                                    isRepeating(values) && values.ends === 'AFTER',
                            },
                        ],
                    },
                    // On a row of their own, under what they belong to.
                    {
                        fields: [
                            ...WEEKDAYS.map((day) => ({
                                name: `is_on_${day}` as const,
                                label: weekdayName(day),
                                type: 'checkbox' as const,
                                isVisible: isWeekly,
                            })),
                        ],
                    },
                    {
                        title: t('Details'),
                        fields: [
                            { name: 'location', label: t('Location'), span: 6 },
                            {
                                name: 'room_id',
                                label: t('Room'),
                                type: 'combobox',
                                options: rooms,
                                span: 6,
                            },
                            {
                                name: 'attendees',
                                label: t('People invited'),
                                type: 'textarea',
                                hint: t('One name on each line'),
                                span: 12,
                            },
                            {
                                name: 'should_remind_0',
                                label: t('Remind at the start'),
                                type: 'checkbox',
                            },
                            {
                                name: 'should_remind_10',
                                label: t('Remind 10 min before'),
                                type: 'checkbox',
                            },
                            {
                                name: 'should_remind_30',
                                label: t('Remind 30 min before'),
                                type: 'checkbox',
                            },
                            {
                                name: 'should_remind_60',
                                label: t('Remind 1 hour before'),
                                type: 'checkbox',
                            },
                            {
                                name: 'should_remind_1440',
                                label: t('Remind 1 day before'),
                                type: 'checkbox',
                            },
                            {
                                name: 'description',
                                label: t('Description'),
                                type: 'textarea',
                                span: 12,
                            },
                        ],
                    },
                ],
            },
        ],
    });
}
