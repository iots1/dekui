import { addDays, atOf } from '@dekui/desktop-shell';

import type { ISeedContract } from './interfaces/seed-contract.interface.ts';
import type { ISeedEvent } from './interfaces/seed-event.interface.ts';
import type { ISeedStay } from './interfaces/seed-stay.interface.ts';

export const onToday = <Row extends ISeedStay>(
    rows: Row[],
    today: string,
): (Omit<Row, keyof ISeedStay> & { arrival_date: string; departure_date: string })[] =>
    rows.map(({ arrival_offset, nights, ...row }) => {
        const arrival_date = addDays(today, arrival_offset);
        return { ...row, arrival_date, departure_date: addDays(arrival_date, nights) };
    });

export const startingFrom = <Row extends ISeedContract>(
    rows: Row[],
    today: string,
): (Omit<Row, keyof ISeedContract> & { start_date: string })[] =>
    rows.map(({ start_offset, ...row }) => ({ ...row, start_date: addDays(today, start_offset) }));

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
