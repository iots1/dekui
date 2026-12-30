/** A lease over three years has to be registered, which this form does not cover. */
export const MAX_MONTHS = 36;
/** Deposit and rent paid in advance, together, in months of rent. */
export const MAX_MONEY_UP_FRONT = 3;
/** A bill goes out on the 1st, at least three days before it is due. */
export const PAYMENT_DUE_DAYS = { first: 4, last: 28 } as const;
