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
