import type { Breach } from '../types/breach.type.ts';

export interface ISettlement {
    deposit_refund: number;
    refund_due_date: string;
    /** What the deposit did not cover. */
    tenant_owes: number;
    prepaid_rent: number;
    prepaid_due_date: string;
    /** Why the tenant had no right to leave early; empty when they had, or did not leave early. */
    breaches: Breach[];
}
