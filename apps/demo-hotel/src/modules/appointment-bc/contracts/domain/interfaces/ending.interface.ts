/** What ending writes, and what it came to. */
export interface IEnding {
    ended_by: string;
    notice_date: string;
    move_out_date: string;
    damage_amount: number;
    unpaid_amount: number;
    prepaid_rent: number;
    deposit_refund: number;
    refund_due_date: string;
    tenant_owes: number;
}
