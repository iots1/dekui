import { addDays } from '@dekui/desktop-shell';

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
