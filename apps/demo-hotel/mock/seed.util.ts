import { addDays, atOf } from '@dekui/desktop-shell';

/** A row of data/reservations.json counts days from today, so the demo never goes stale. */
export interface SeedStay {
    arrival_offset: number;
    nights: number;
}

export const onToday = <Row extends SeedStay>(
    rows: Row[],
    today: string,
): (Omit<Row, keyof SeedStay> & { arrival_date: string; departure_date: string })[] =>
    rows.map(({ arrival_offset, nights, ...row }) => {
        const arrival_date = addDays(today, arrival_offset);
        return { ...row, arrival_date, departure_date: addDays(arrival_date, nights) };
    });

/** A row of data/contracts.json starts some days from today, for the same reason. */
export interface SeedContract {
    start_offset: number;
}

export const startingFrom = <Row extends SeedContract>(
    rows: Row[],
    today: string,
): (Omit<Row, keyof SeedContract> & { start_date: string })[] =>
    rows.map(({ start_offset, ...row }) => ({ ...row, start_date: addDays(today, start_offset) }));

/** A row of data/events.json stands some days from today, with hours or whole days. */
export interface SeedEvent {
    day_offset: number;
    /** A whole day or more, when there are no hours. */
    days?: number;
    start_time?: string;
    end_time?: string;
}

export const onCalendar = <Row extends SeedEvent>(
    rows: Row[],
    today: string,
): (Omit<Row, keyof SeedEvent> & { is_all_day: boolean; starts_at: string; ends_at: string })[] =>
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
