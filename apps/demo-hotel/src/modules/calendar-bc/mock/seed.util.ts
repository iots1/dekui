import { addDays, atOf } from '@dekui/desktop-shell';

import type { ISeedEvent } from './interfaces/seed-event.interface.ts';

export const onCalendar = <Row extends ISeedEvent>(
    rows: Row[],
    today: string,
): (Omit<Row, keyof ISeedEvent> & { is_all_day: boolean; starts_at: string; ends_at: string })[] =>
    rows.map(({ day_offset, days, start_time, end_time, ...row }) => {
        const day = addDays(today, day_offset);
        const isAllDay = start_time === undefined;
        return {
            ...row,
            is_all_day: isAllDay,
            starts_at: isAllDay ? atOf(day) : `${day}T${start_time}`,
            ends_at: isAllDay ? atOf(addDays(day, days ?? 1)) : `${day}T${end_time ?? start_time}`,
        };
    });
