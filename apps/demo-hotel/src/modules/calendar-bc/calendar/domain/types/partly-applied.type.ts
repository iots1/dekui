/** Some rows were written before one was refused: the same changes must not be sent again. */
export type PartlyApplied = { code: 'PARTLY_APPLIED'; cause: unknown };
