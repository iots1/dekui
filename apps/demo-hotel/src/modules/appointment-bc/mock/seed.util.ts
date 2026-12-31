import { addDays } from '@dekui/desktop-shell';

import type { ISeedContract } from './interfaces/seed-contract.interface.ts';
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
