export interface ILeaseData {
    number: string;
    /** Written out, or dots to fill in by hand. */
    signedDate: string;
    lessor: { name: string; address: string; phone: string; signatory: string };
    tenant: { name: string; address: string; phone: string };
    room: { number: string; floor: number; type: string };
    months: number;
    startDate: string;
    endDate: string;
    rent: string;
    deposit: string;
    advance: string;
    dueDay: number;
}
