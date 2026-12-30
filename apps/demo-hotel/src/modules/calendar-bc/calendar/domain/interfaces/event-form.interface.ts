import type { Frequency } from '../types/frequency.type.ts';

export interface IEventForm {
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
    is_on_0: boolean;
    is_on_1: boolean;
    is_on_2: boolean;
    is_on_3: boolean;
    is_on_4: boolean;
    is_on_5: boolean;
    is_on_6: boolean;
    ends: 'NEVER' | 'ON' | 'AFTER';
    until: string;
    count: number;
    location: string;
    room_id: string;
    attendees: string;
    should_remind_0: boolean;
    should_remind_10: boolean;
    should_remind_30: boolean;
    should_remind_60: boolean;
    should_remind_1440: boolean;
    description: string;
}
