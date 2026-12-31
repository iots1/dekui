/** A contract with the names a person reads, made by the presenter. */
export interface IContractRow {
    id: string;
    contract_number: string;
    tenant: string;
    room: string;
    start_date: string;
    months: number;
    monthly_rent: number;
    status: string;
}
