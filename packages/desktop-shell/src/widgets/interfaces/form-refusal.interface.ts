/** What a refused save says, and where. */
export interface IFormRefusal {
    /** The field it is said of; null when it is said of the whole form. */
    field: string | null;
    message: string;
}
