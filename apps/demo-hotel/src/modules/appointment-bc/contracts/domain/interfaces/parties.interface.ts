/** The parties as they were when signing: a signed paper does not follow later edits. */
export interface IParties {
    lessor_name: string;
    lessor_address: string;
    lessor_phone: string;
    lessor_signatory: string;
    tenant_name: string;
    tenant_address: string;
    tenant_phone: string;
}
