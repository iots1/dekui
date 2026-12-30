import type { EndedBy } from '../types/ended-by.type.ts';

/** What is typed when a contract ends. */
export interface IEndingInput {
    ended_by: EndedBy;
    /** The day the other side was told. */
    notice_date: string;
    /** The day the room is handed back; the room is free from then. */
    move_out_date: string;
    damage_amount: number;
    unpaid_amount: number;
    /** Rent paid ahead for days that will not be lived in. */
    prepaid_rent: number;
}
