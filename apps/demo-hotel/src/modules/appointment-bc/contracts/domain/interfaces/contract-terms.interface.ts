/** What is agreed, and typed into the form. */
export interface IContractTerms {
    guest_id: string;
    room_id: string;
    /** ISO date. The contract runs `months` whole months from it. */
    start_date: string;
    months: number;
    monthly_rent: number;
    deposit_amount: number;
    advance_rent: number;
    payment_due_day: number;
}
