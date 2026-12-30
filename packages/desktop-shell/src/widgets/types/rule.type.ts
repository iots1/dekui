/** A fixed answer, or one that depends on what is filled in. */
export type Rule<Values, Answer> = Answer | ((values: Partial<Values>) => Answer);
